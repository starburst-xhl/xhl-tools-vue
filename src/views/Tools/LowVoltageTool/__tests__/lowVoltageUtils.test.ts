import { describe, it, expect } from 'vitest'
import {
  buildRackCsv,
  calcRack,
  calcSubnet,
  calcSurveillance,
  ipToString,
  parseIpv4,
  T568A_PINOUT,
  T568B_PINOUT,
} from '@/utils/Tools/low_voltage_utils'

describe('弱电工具核心逻辑', () => {
  describe('parseIpv4', () => {
    it('解析合法 IPv4 地址', () => {
      expect(parseIpv4('192.168.1.10')).toBe(3232235786)
    })

    it('解析 0.0.0.0 与 255.255.255.255', () => {
      expect(parseIpv4('0.0.0.0')).toBe(0)
      expect(parseIpv4('255.255.255.255')).toBe(0xffffffff)
    })

    it('忽略首尾空白', () => {
      expect(parseIpv4(' 10.0.0.1 ')).toBe(parseIpv4('10.0.0.1'))
    })

    it('非法格式返回 null', () => {
      expect(parseIpv4('192.168.1')).toBeNull()
      expect(parseIpv4('192.168.1.1.1')).toBeNull()
      expect(parseIpv4('192.168.1.a')).toBeNull()
      expect(parseIpv4('192.168.1.256')).toBeNull()
      expect(parseIpv4('192..1.1')).toBeNull()
      expect(parseIpv4('')).toBeNull()
    })
  })

  describe('ipToString', () => {
    it('与 parseIpv4 互为逆运算', () => {
      const ip = '172.16.254.1'
      expect(ipToString(parseIpv4(ip)!)).toBe(ip)
    })
  })

  describe('calcSubnet', () => {
    it('/24 子网计算正确', () => {
      const result = calcSubnet('192.168.1.10', 24)!
      expect(result.cidr).toBe('192.168.1.0/24')
      expect(result.subnetMask).toBe('255.255.255.0')
      expect(result.networkAddress).toBe('192.168.1.0')
      expect(result.broadcastAddress).toBe('192.168.1.255')
      expect(result.firstUsable).toBe('192.168.1.1')
      expect(result.lastUsable).toBe('192.168.1.254')
      expect(result.usableHosts).toBe(254)
      expect(result.totalAddresses).toBe(256)
    })

    it('/16 子网计算正确', () => {
      const result = calcSubnet('10.1.2.3', 16)!
      expect(result.subnetMask).toBe('255.255.0.0')
      expect(result.networkAddress).toBe('10.1.0.0')
      expect(result.broadcastAddress).toBe('10.1.255.255')
      expect(result.usableHosts).toBe(65534)
    })

    it('/31 按点对点链路处理，两个地址均可用', () => {
      const result = calcSubnet('192.168.1.10', 31)!
      expect(result.networkAddress).toBe('192.168.1.10')
      expect(result.broadcastAddress).toBe('192.168.1.11')
      expect(result.usableHosts).toBe(2)
      expect(result.firstUsable).toBe('192.168.1.10')
      expect(result.lastUsable).toBe('192.168.1.11')
    })

    it('/32 只有一个地址', () => {
      const result = calcSubnet('192.168.1.10', 32)!
      expect(result.usableHosts).toBe(1)
      expect(result.networkAddress).toBe('192.168.1.10')
      expect(result.broadcastAddress).toBe('192.168.1.10')
    })

    it('/0 覆盖全部地址空间', () => {
      const result = calcSubnet('8.8.8.8', 0)!
      expect(result.subnetMask).toBe('0.0.0.0')
      expect(result.networkAddress).toBe('0.0.0.0')
      expect(result.broadcastAddress).toBe('255.255.255.255')
      expect(result.totalAddresses).toBe(2 ** 32)
      expect(result.usableHosts).toBe(2 ** 32 - 2)
    })

    it('非法 IP 或前缀返回 null', () => {
      expect(calcSubnet('999.1.1.1', 24)).toBeNull()
      expect(calcSubnet('192.168.1.1', -1)).toBeNull()
      expect(calcSubnet('192.168.1.1', 33)).toBeNull()
      expect(calcSubnet('192.168.1.1', 24.5)).toBeNull()
    })
  })

  describe('calcRack', () => {
    it('统计设备总 U 数', () => {
      const result = calcRack([
        { name: '交换机', unit: 1, quantity: 2 },
        { name: '硬盘录像机', unit: 4, quantity: 1 },
      ])
      expect(result.totalUnits).toBe(6)
      expect(result.recommendedRack).toBe(6)
      expect(result.remainingUnits).toBe(0)
      expect(result.utilization).toBe(100)
    })

    it('推荐能容纳设备的最小常见规格', () => {
      const result = calcRack([{ name: '服务器', unit: 2, quantity: 3 }])
      expect(result.totalUnits).toBe(6)
      expect(result.recommendedRack).toBe(6)

      const bigger = calcRack([{ name: '服务器', unit: 2, quantity: 5 }])
      expect(bigger.totalUnits).toBe(10)
      expect(bigger.recommendedRack).toBe(12)
      expect(bigger.remainingUnits).toBe(2)
    })

    it('空清单返回 0', () => {
      const result = calcRack([])
      expect(result.totalUnits).toBe(0)
      expect(result.recommendedRack).toBe(6)
    })

    it('超出 47U 时无可推荐规格', () => {
      const result = calcRack([{ name: '设备', unit: 10, quantity: 5 }])
      expect(result.recommendedRack).toBeNull()
      expect(result.remainingUnits).toBe(0)
      expect(result.utilization).toBe(0)
    })

    it('负数按 0 处理', () => {
      const result = calcRack([{ name: '异常', unit: -2, quantity: 3 }])
      expect(result.totalUnits).toBe(0)
    })
  })

  describe('buildRackCsv', () => {
    const devices = [
      { name: '交换机', unit: 1, quantity: 2 },
      { name: '硬盘录像机', unit: 4, quantity: 1 },
    ]

    it('包含 BOM 以便 Excel 识别中文', () => {
      expect(buildRackCsv(devices, calcRack(devices)).startsWith('\ufeff')).toBe(true)
    })

    it('输出设备明细与汇总信息', () => {
      const csv = buildRackCsv(devices, calcRack(devices))
      expect(csv).toContain('设备名称,占用U数,数量,小计U数')
      expect(csv).toContain('交换机,1,2,2')
      expect(csv).toContain('硬盘录像机,4,1,4')
      expect(csv).toContain('设备总U数,6')
      expect(csv).toContain('建议机柜规格,6U')
      expect(csv).toContain('剩余空间,0U')
      expect(csv).toContain('使用率,100%')
    })

    it('转义包含逗号或引号的设备名称', () => {
      const csv = buildRackCsv(
        [{ name: '交换机,核心', unit: 1, quantity: 1 }],
        calcRack([{ name: '交换机,核心', unit: 1, quantity: 1 }]),
      )
      expect(csv).toContain('"交换机,核心",1,1,1')
    })

    it('超出常见规格时汇总显示需定制', () => {
      const bigDevices = [{ name: '设备', unit: 10, quantity: 5 }]
      const csv = buildRackCsv(bigDevices, calcRack(bigDevices))
      expect(csv).toContain('建议机柜规格,需定制')
      expect(csv).toContain('使用率,—')
    })
  })

  describe('calcSurveillance', () => {
    it('单路 4Mbps 全天录像每天约 42.19GB', () => {
      const result = calcSurveillance({
        cameraCount: 1,
        bitrateMbps: 4,
        days: 30,
        hoursPerDay: 24,
        diskCapacityTb: 4,
      })
      expect(result.perCameraDailyGb).toBeCloseTo(42.1875, 4)
      expect(result.dailyGb).toBeCloseTo(42.1875, 4)
      expect(result.totalGb).toBeCloseTo(1265.625, 3)
      expect(result.totalTb).toBeCloseTo(1.2359619140625, 6)
      expect(result.disksNeeded).toBe(1)
    })

    it('多路摄像头与多块硬盘向上取整', () => {
      const result = calcSurveillance({
        cameraCount: 10,
        bitrateMbps: 4,
        days: 30,
        hoursPerDay: 24,
        diskCapacityTb: 4,
      })
      expect(result.dailyGb).toBeCloseTo(421.875, 3)
      expect(result.totalTb).toBeCloseTo(12.359619140625, 6)
      expect(result.disksNeeded).toBe(4)
    })

    it('录像时长减半时容量减半', () => {
      const full = calcSurveillance({
        cameraCount: 1,
        bitrateMbps: 2,
        days: 10,
        hoursPerDay: 24,
        diskCapacityTb: 4,
      })
      const half = calcSurveillance({
        cameraCount: 1,
        bitrateMbps: 2,
        days: 10,
        hoursPerDay: 12,
        diskCapacityTb: 4,
      })
      expect(half.totalGb).toBeCloseTo(full.totalGb / 2, 6)
    })

    it('硬盘容量为 0 时避免除零', () => {
      const result = calcSurveillance({
        cameraCount: 1,
        bitrateMbps: 1,
        days: 1,
        hoursPerDay: 24,
        diskCapacityTb: 0,
      })
      expect(result.disksNeeded).toBe(0)
    })
  })

  describe('网线线序数据', () => {
    it('两种标准均包含 8 个针脚', () => {
      expect(T568A_PINOUT).toHaveLength(8)
      expect(T568B_PINOUT).toHaveLength(8)
      expect(T568A_PINOUT.map((pin) => pin.pin)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    })

    it('两种标准仅在 1、2、3、6 针脚不同', () => {
      const differentPins = T568A_PINOUT.filter(
        (pin, index) => pin.name !== T568B_PINOUT[index].name,
      ).map((pin) => pin.pin)
      expect(differentPins).toEqual([1, 2, 3, 6])
    })

    it('T568B 1 号针脚为橙白，T568A 为绿白', () => {
      expect(T568B_PINOUT[0].name).toBe('橙白')
      expect(T568A_PINOUT[0].name).toBe('绿白')
    })
  })
})
