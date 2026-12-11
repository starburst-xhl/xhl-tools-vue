/**
 * 弱电工具核心逻辑
 * 抽离为纯函数，便于单元测试且组件与测试共用同一实现
 */

/* ==================== 网线线序 ==================== */

export interface PinColor {
  pin: number
  name: string
  hex: string
  /** 双色线（如橙白），展示为条纹 */
  striped: boolean
}

export const T568A_PINOUT: PinColor[] = [
  { pin: 1, name: '绿白', hex: '#2f9e44', striped: true },
  { pin: 2, name: '绿', hex: '#2f9e44', striped: false },
  { pin: 3, name: '橙白', hex: '#ff922b', striped: true },
  { pin: 4, name: '蓝', hex: '#1971c2', striped: false },
  { pin: 5, name: '蓝白', hex: '#1971c2', striped: true },
  { pin: 6, name: '橙', hex: '#ff922b', striped: false },
  { pin: 7, name: '棕白', hex: '#8b5a2b', striped: true },
  { pin: 8, name: '棕', hex: '#8b5a2b', striped: false },
]

export const T568B_PINOUT: PinColor[] = [
  { pin: 1, name: '橙白', hex: '#ff922b', striped: true },
  { pin: 2, name: '橙', hex: '#ff922b', striped: false },
  { pin: 3, name: '绿白', hex: '#2f9e44', striped: true },
  { pin: 4, name: '蓝', hex: '#1971c2', striped: false },
  { pin: 5, name: '蓝白', hex: '#1971c2', striped: true },
  { pin: 6, name: '绿', hex: '#2f9e44', striped: false },
  { pin: 7, name: '棕白', hex: '#8b5a2b', striped: true },
  { pin: 8, name: '棕', hex: '#8b5a2b', striped: false },
]

/* ==================== IP 子网计算 ==================== */

export interface SubnetResult {
  cidr: string
  subnetMask: string
  networkAddress: string
  broadcastAddress: string
  firstUsable: string
  lastUsable: string
  usableHosts: number
  totalAddresses: number
}

/**
 * 解析 IPv4 地址为 32 位无符号整数，非法时返回 null
 */
export function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split('.')
  if (parts.length !== 4) return null

  let value = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const octet = Number(part)
    if (octet > 255) return null
    value = ((value << 8) | octet) >>> 0
  }
  return value
}

/**
 * 将 32 位无符号整数转换回 IPv4 字符串
 */
export function ipToString(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 0xff).join('.')
}

/**
 * 根据 IP 与 CIDR 前缀计算子网信息，非法输入返回 null
 */
export function calcSubnet(ip: string, prefix: number): SubnetResult | null {
  const ipValue = parseIpv4(ip)
  if (ipValue === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) return null

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const network = (ipValue & mask) >>> 0
  const broadcast = (network | (~mask >>> 0)) >>> 0
  const totalAddresses = 2 ** (32 - prefix)

  // /31 点对点链路两个地址均可用，/32 仅一个地址
  const usableHosts = prefix >= 32 ? 1 : prefix === 31 ? 2 : totalAddresses - 2
  const firstUsable = prefix >= 31 ? network : (network + 1) >>> 0
  const lastUsable = prefix >= 31 ? broadcast : (broadcast - 1) >>> 0

  return {
    cidr: `${ipToString(network)}/${prefix}`,
    subnetMask: ipToString(mask),
    networkAddress: ipToString(network),
    broadcastAddress: ipToString(broadcast),
    firstUsable: ipToString(firstUsable),
    lastUsable: ipToString(lastUsable),
    usableHosts,
    totalAddresses,
  }
}

/* ==================== 机柜 U 数计算 ==================== */

/** 常见机柜规格（U） */
export const RACK_SIZES = [6, 9, 12, 15, 18, 22, 27, 32, 37, 42, 47]

export interface RackDevice {
  name: string
  unit: number
  quantity: number
}

export interface RackResult {
  totalUnits: number
  recommendedRack: number | null
  remainingUnits: number
  utilization: number
}

export function calcRack(devices: RackDevice[]): RackResult {
  const totalUnits = devices.reduce(
    (sum, device) => sum + Math.max(0, device.unit) * Math.max(0, device.quantity),
    0,
  )
  const recommendedRack = RACK_SIZES.find((size) => size >= totalUnits) ?? null

  return {
    totalUnits,
    recommendedRack,
    remainingUnits: recommendedRack ? recommendedRack - totalUnits : 0,
    utilization: recommendedRack ? Math.round((totalUnits / recommendedRack) * 100) : 0,
  }
}

const escapeCsvCell = (value: string | number): string => {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * 生成机柜 U 数计算结果 CSV（含 BOM，便于 Excel 正确识别中文）
 */
export function buildRackCsv(devices: RackDevice[], result: RackResult): string {
  const rows: Array<Array<string | number>> = [
    ['设备名称', '占用U数', '数量', '小计U数'],
    ...devices.map((device) => [
      device.name,
      device.unit,
      device.quantity,
      Math.max(0, device.unit) * Math.max(0, device.quantity),
    ]),
    [],
    ['设备总U数', result.totalUnits],
    ['建议机柜规格', result.recommendedRack ? `${result.recommendedRack}U` : '需定制'],
    ['剩余空间', result.recommendedRack ? `${result.remainingUnits}U` : '—'],
    ['使用率', result.recommendedRack ? `${result.utilization}%` : '—'],
  ]

  const content = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
  return `\ufeff${content}`
}

/* ==================== 监控存储容量计算 ==================== */

export interface SurveillanceParams {
  cameraCount: number
  bitrateMbps: number
  days: number
  hoursPerDay: number
  diskCapacityTb: number
}

export interface SurveillanceResult {
  perCameraDailyGb: number
  dailyGb: number
  totalGb: number
  totalTb: number
  disksNeeded: number
}

/**
 * 容量(GB) = 码率(Mbps) × 3600 × 时长(h) ÷ 8 ÷ 1024
 * 存储换算按 1 TB = 1024 GB 计算
 */
export function calcSurveillance(params: SurveillanceParams): SurveillanceResult {
  const cameraCount = Math.max(0, Number(params.cameraCount) || 0)
  const bitrateMbps = Math.max(0, Number(params.bitrateMbps) || 0)
  const days = Math.max(0, Number(params.days) || 0)
  const hoursPerDay = Math.max(0, Number(params.hoursPerDay) || 0)
  const diskCapacityTb = Math.max(0, Number(params.diskCapacityTb) || 0)

  const perCameraDailyGb = (bitrateMbps * 3600 * hoursPerDay) / 8 / 1024
  const dailyGb = perCameraDailyGb * cameraCount
  const totalGb = dailyGb * days
  const totalTb = totalGb / 1024
  const disksNeeded = diskCapacityTb > 0 ? Math.ceil(totalTb / diskCapacityTb) : 0

  return { perCameraDailyGb, dailyGb, totalGb, totalTb, disksNeeded }
}
