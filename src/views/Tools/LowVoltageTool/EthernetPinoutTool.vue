<script setup lang="ts">
import { computed, ref } from "vue";
import ToolTips from "@/components/ToolTips.vue";
import { T568A_PINOUT, T568B_PINOUT, type PinColor } from "@/utils/Tools/low_voltage_utils";

const standard = ref<"A" | "B">("B");
const simulatedPins = computed(() => (standard.value === "A" ? T568A_PINOUT : T568B_PINOUT));

const pins = T568A_PINOUT.map((a, index) => {
  const b = T568B_PINOUT[index];
  return {
    pin: a.pin,
    a,
    b,
    different: a.name !== b.name,
  };
});

/* ===== 仿 3D 透视几何 =====
 * 画布 480 宽，顶面为梯形：前端边 y=256 较宽，后端边 y=120 收窄。
 * 8 根线芯沿透视方向收拢，针脚 1~8 在前端从左到右排列。
 */

const BODY_PATH =
  "M 96 256 L 384 256 Q 400 256 397 242 L 360 134 Q 357 120 342 120 " +
  "L 138 120 Q 123 120 120 134 L 83 242 Q 80 256 96 256 Z";

const FRONT_X = [110, 147, 184, 221, 258, 295, 332, 369];
const frontX = (index: number) => FRONT_X[index];
const backX = (index: number) => 240 + (FRONT_X[index] - 240) * 0.72;

const wirePath = (index: number) => {
  const fx = frontX(index);
  const bx = backX(index);
  return (
    `M ${fx - 11} 254 L ${fx + 11} 254 L ${bx + 8} 134 ` +
    `Q ${bx + 8} 126 ${bx} 126 Q ${bx - 8} 126 ${bx - 8} 134 Z`
  );
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* 触点凹槽：从式样看是嵌进顶面的方形开口，随透视略微收窄 */
const slotPath = (index: number) => {
  const fx = frontX(index);
  const cxBack = lerp(fx, backX(index), (254 - 228.5) / (254 - 126));
  const hf = 14.5;
  const hb = 12.5;
  return (
    `M ${fx - hf} 254.5 L ${fx + hf} 254.5 L ${cxBack + hb} 231 ` +
    `Q ${cxBack + hb} 228.5 ${cxBack + hb - 2.5} 228.5 ` +
    `L ${cxBack - hb + 2.5} 228.5 Q ${cxBack - hb} 228.5 ${cxBack - hb} 231 Z`
  );
};

/* 金手指：嵌在凹槽内的梯形金属片，前端略宽 */
const padPath = (index: number) => {
  const fx = frontX(index);
  const cxBack = lerp(fx, backX(index), (254 - 231) / (254 - 126));
  const hf = 12;
  const hb = 10.5;
  return (
    `M ${fx - hf} 253.5 L ${fx + hf} 253.5 L ${cxBack + hb} 233.5 ` +
    `Q ${cxBack + hb} 231 ${cxBack + hb - 2.5} 231 ` +
    `L ${cxBack - hb + 2.5} 231 Q ${cxBack - hb} 231 ${cxBack - hb} 233.5 Z`
  );
};

/* ===== 线对交互：同一基色（去掉「白」）的两根线绞合为一对 ===== */

const baseColor = (name: string) => name.replace("白", "");
const hoveredPin = ref<number | null>(null);

const pairPartners = computed(() => {
  const map = new Map<number, number>();
  for (const pin of simulatedPins.value) {
    const partner = simulatedPins.value.find(
      (other) => other.pin !== pin.pin && baseColor(other.name) === baseColor(pin.name),
    );
    if (partner) map.set(pin.pin, partner.pin);
  }
  return map;
});

const columnOpacity = (pin: number) => {
  const hovered = hoveredPin.value;
  if (hovered === null || hovered === pin) return 1;
  return pairPartners.value.get(hovered) === pin ? 1 : 0.25;
};

const pairCaption = computed(() => {
  const hovered = hoveredPin.value;
  if (hovered === null) {
    return "悬停线芯可查看线对关系 · 百兆以太网使用 1、2、3、6 针脚";
  }
  const pin = simulatedPins.value.find((item) => item.pin === hovered);
  const partner = simulatedPins.value.find(
    (item) => item.pin === pairPartners.value.get(hovered),
  );
  if (!pin || !partner) return "";
  return `针脚 ${hovered}（${pin.name}）与针脚 ${partner.pin}（${partner.name}）绞合为${baseColor(pin.name)}色对`;
});

const swatchStyle = (pin: PinColor) =>
  pin.striped
    ? {
        backgroundColor: "#ffffff",
        backgroundImage: `repeating-linear-gradient(45deg, ${pin.hex} 0, ${pin.hex} 3px, #ffffff 3px, #ffffff 6px)`,
      }
    : { backgroundColor: pin.hex };
</script>

<template>
  <div class="pinout-tool">
    <div class="content-card">
      <div class="section-title">T568A / T568B 线序对照</div>
      <div class="pinout-tool__table">
        <div class="pinout-tool__row pinout-tool__row--head">
          <span class="pinout-tool__pin">针脚</span>
          <span class="pinout-tool__cell">T568A</span>
          <span class="pinout-tool__cell">T568B</span>
        </div>
        <div
          v-for="item in pins"
          :key="item.pin"
          class="pinout-tool__row"
          :class="{ 'pinout-tool__row--different': item.different }"
        >
          <span class="pinout-tool__pin">{{ item.pin }}</span>
          <span class="pinout-tool__cell">
            <span class="pinout-tool__swatch" :style="swatchStyle(item.a)"></span>
            {{ item.a.name }}
          </span>
          <span class="pinout-tool__cell">
            <span class="pinout-tool__swatch" :style="swatchStyle(item.b)"></span>
            {{ item.b.name }}
          </span>
        </div>
      </div>
      <p class="pinout-tool__note">
        高亮行为两种标准不同的针脚（1、2、3、6），其余针脚线序一致。
      </p>
    </div>

    <div class="content-card">
      <div class="pinout-tool__sim-header">
        <div class="section-title">RJ45 水晶头仿真</div>
        <a-radio-group v-model:value="standard" size="small" button-style="solid">
          <a-radio-button value="B">T568B</a-radio-button>
          <a-radio-button value="A">T568A</a-radio-button>
        </a-radio-group>
      </div>

      <div class="pinout-tool__sim">
        <svg
          class="pinout-tool__svg"
          viewBox="0 28 480 312"
          role="img"
          :aria-label="`T568${standard} 水晶头线序仿真，斜上方视角`"
        >
          <defs>
            <linearGradient id="sim-face" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f2f7fb" />
              <stop offset="60%" stop-color="#e1eaf2" />
              <stop offset="100%" stop-color="#d2dfe9" />
            </linearGradient>
            <linearGradient id="sim-side" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#b7c6d4" />
              <stop offset="100%" stop-color="#8fa1b2" />
            </linearGradient>
            <linearGradient id="sim-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fff0bd" />
              <stop offset="45%" stop-color="#e8c058" />
              <stop offset="100%" stop-color="#b8891f" />
            </linearGradient>
            <linearGradient id="sim-slot" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1e262e" />
              <stop offset="60%" stop-color="#2b353f" />
              <stop offset="100%" stop-color="#3f4a56" />
            </linearGradient>
            <linearGradient id="sim-pad-bevel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.42" />
              <stop offset="28%" stop-color="#ffffff" stop-opacity="0" />
              <stop offset="72%" stop-color="#000000" stop-opacity="0" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0.28" />
            </linearGradient>
            <linearGradient id="sim-wire-shade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.4" />
              <stop offset="28%" stop-color="#ffffff" stop-opacity="0.04" />
              <stop offset="68%" stop-color="#000000" stop-opacity="0.04" />
              <stop offset="100%" stop-color="#000000" stop-opacity="0.26" />
            </linearGradient>
            <linearGradient id="sim-glass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22" />
              <stop offset="45%" stop-color="#ffffff" stop-opacity="0.06" />
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
            </linearGradient>
            <linearGradient id="sim-cable" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#39434f" />
              <stop offset="38%" stop-color="#6e7c8b" />
              <stop offset="100%" stop-color="#2c3540" />
            </linearGradient>
            <linearGradient id="sim-boot" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#cfdbe6" />
              <stop offset="45%" stop-color="#eef4f9" />
              <stop offset="100%" stop-color="#b8c7d5" />
            </linearGradient>
            <filter id="sim-shadow" x="-20%" y="-20%" width="140%" height="160%">
              <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#1e293b" flood-opacity="0.18" />
            </filter>
            <filter id="sim-pad-blur" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="1.1" />
            </filter>
            <clipPath id="sim-body-clip">
              <path :d="BODY_PATH" />
            </clipPath>
            <pattern
              v-for="pin in simulatedPins"
              :id="`sim-stripe-${pin.pin}`"
              :key="`pattern-${pin.pin}`"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="7" height="7" fill="#ffffff" />
              <rect v-if="pin.striped" width="3.5" height="7" :fill="pin.hex" />
            </pattern>
          </defs>

          <!-- 落地投影 -->
          <ellipse cx="240" cy="282" rx="158" ry="9" fill="#1e293b" opacity="0.07" />

          <!-- 线缆与护套（位于插头后方） -->
          <path
            d="M 224 122 L 228 62 Q 228.5 54 240 54 Q 251.5 54 252 62 L 256 122 Z"
            fill="url(#sim-cable)"
          />
          <path d="M 233 118 L 236 62" stroke="#ffffff" stroke-width="4" stroke-opacity="0.16" stroke-linecap="round" />
          <path
            d="M 214 126 L 219 104 Q 220 96 228 96 L 252 96 Q 260 96 261 104 L 266 126 Z"
            fill="url(#sim-boot)"
            stroke="#a9b8c7"
            stroke-width="1.2"
          />
          <path d="M 219 106 L 261 106 M 217 115 L 263 115" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.5" />

          <!-- 壳体厚度（侧边） -->
          <path :d="BODY_PATH" transform="translate(0, 14)" fill="url(#sim-side)" filter="url(#sim-shadow)" />

          <!-- 透明顶面 -->
          <path :d="BODY_PATH" fill="url(#sim-face)" stroke="#a9b8c7" stroke-width="1.5" />
          <text x="240" y="266" text-anchor="middle" font-size="9" letter-spacing="2.5" fill="#93a4b5" opacity="0.8">
            RJ45
          </text>

          <!-- 线芯列：线芯 + 触点凹槽 + 金手指 + 标注 -->
          <g
            v-for="(pin, index) in simulatedPins"
            :key="`column-${pin.pin}`"
            class="pinout-tool__wire-group"
            :style="{ opacity: columnOpacity(pin.pin) }"
            @mouseenter="hoveredPin = pin.pin"
            @mouseleave="hoveredPin = null"
          >
            <path :d="wirePath(index)" :fill="pin.striped ? `url(#sim-stripe-${pin.pin})` : pin.hex" />
            <path :d="wirePath(index)" fill="url(#sim-wire-shade)" />
            <path
              :d="slotPath(index)"
              fill="url(#sim-slot)"
              stroke="#1a222a"
              stroke-opacity="0.55"
              stroke-width="1"
            />
            <path
              :d="slotPath(index)"
              fill="none"
              stroke="#ffffff"
              stroke-opacity="0.14"
              stroke-width="0.8"
            />
            <path
              :d="padPath(index)"
              fill="#1e293b"
              opacity="0.4"
              filter="url(#sim-pad-blur)"
              transform="translate(0.8, 1.4)"
            />
            <path :d="padPath(index)" fill="url(#sim-gold)" stroke="#9c7418" stroke-width="0.7" />
            <path :d="padPath(index)" fill="url(#sim-pad-bevel)" />
            <text :x="frontX(index)" y="294" text-anchor="middle" class="pinout-tool__pin-no">
              {{ pin.pin }}
            </text>
            <text :x="frontX(index)" y="310" text-anchor="middle" class="pinout-tool__label">
              {{ pin.name }}
            </text>
          </g>

          <!-- 透明塑料反光与棱边高光 -->
          <g clip-path="url(#sim-body-clip)" pointer-events="none">
            <rect x="70" y="110" width="340" height="160" fill="url(#sim-glass)" />
            <path d="M 112 250 L 158 130 L 190 130 L 144 250 Z" fill="#ffffff" opacity="0.1" />
          </g>
          <path d="M 140 124 L 340 124" stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.2" />
          <path d="M 98 258 L 382 258" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1" />
        </svg>

        <div
          class="pinout-tool__caption"
          :class="{ 'pinout-tool__caption--active': hoveredPin !== null }"
        >
          {{ pairCaption }}
        </div>

        <p class="pinout-tool__note pinout-tool__note--center">
          金属触点朝上、卡扣位于底面时，从左到右依次为 1~8 针脚
        </p>
      </div>
    </div>

    <div class="content-card">
      <div class="section-title">直通线与交叉线</div>
      <div class="pinout-tool__modes">
        <div class="pinout-tool__mode">
          <div class="pinout-tool__mode-name">直通线</div>
          <div class="pinout-tool__mode-desc">两端使用同一标准（同为 T568A 或同为 T568B）</div>
          <div class="pinout-tool__mode-usage">用于不同类设备：电脑—交换机、路由器—交换机</div>
        </div>
        <div class="pinout-tool__mode">
          <div class="pinout-tool__mode-name">交叉线</div>
          <div class="pinout-tool__mode-desc">一端 T568A，另一端 T568B</div>
          <div class="pinout-tool__mode-usage">用于同类设备：电脑—电脑、交换机—交换机</div>
        </div>
      </div>
    </div>

    <ToolTips :tips="[
      'T568B 是国内综合布线最常用的线序标准',
      '百兆网络实际只使用 1、2、3、6 四根线',
      '千兆网络需要 8 根线全部接通，制作时注意线对不拆散',
      '本页内容仅为线序参考，实际操作请遵循现场规范',
    ]" />
  </div>
</template>

<style scoped>
.pinout-tool {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
}

/* ===== 统一样式规范 ===== */

.section-title {
  font-size: var(--font-size-h5);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-title);
  margin-bottom: var(--spacing-md);
}

.content-card {
  background: var(--color-bg);
  padding: var(--spacing-lg);
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border-light);
}

/* ===== 工具特有样式 ===== */

.pinout-tool__table {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
}

.pinout-tool__row {
  display: grid;
  grid-template-columns: 64px 1fr 1fr;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-sm) var(--spacing-md);
  border-radius: var(--radius-md);
  font-size: var(--font-size-body);
  color: var(--color-text-primary);
}

.pinout-tool__row--head {
  font-size: var(--font-size-caption);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-tertiary);
  text-transform: uppercase;
}

.pinout-tool__row--different {
  background: var(--color-primary-bg);
}

.pinout-tool__pin {
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-secondary);
}

.pinout-tool__cell {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
}

.pinout-tool__swatch {
  width: 20px;
  height: 20px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--color-border);
  flex-shrink: 0;
}

.pinout-tool__note {
  margin: var(--spacing-md) 0 0;
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  line-height: var(--line-height-body);
}

.pinout-tool__note--center {
  text-align: center;
}

/* ===== RJ45 仿真视图 ===== */

.pinout-tool__sim-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
  margin-bottom: var(--spacing-lg);
}

.pinout-tool__sim-header .section-title {
  margin-bottom: 0;
}

.pinout-tool__sim {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.pinout-tool__svg {
  display: block;
  width: 100%;
  max-width: 560px;
  height: auto;
}

.pinout-tool__wire-group {
  transition: opacity 0.2s ease;
}

.pinout-tool__pin-no {
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 11px;
  font-weight: 600;
  fill: var(--color-text-secondary);
}

.pinout-tool__label {
  font-size: 10px;
  fill: var(--color-text-tertiary);
}

.pinout-tool__caption {
  margin-top: var(--spacing-xs);
  min-height: 20px;
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  text-align: center;
  transition: color 0.2s ease;
}

.pinout-tool__caption--active {
  color: var(--color-primary);
  font-weight: var(--font-weight-medium);
}

.pinout-tool__modes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: var(--spacing-md);
}

.pinout-tool__mode {
  background: var(--color-bg-component);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
}

.pinout-tool__mode-name {
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-title);
  margin-bottom: var(--spacing-xs);
}

.pinout-tool__mode-desc {
  font-size: var(--font-size-body-sm);
  color: var(--color-text-secondary);
  margin-bottom: var(--spacing-xs);
}

.pinout-tool__mode-usage {
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  line-height: var(--line-height-body);
}

@media (max-width: 767px) {
  .pinout-tool__row {
    grid-template-columns: 48px 1fr 1fr;
    gap: var(--spacing-sm);
    padding: var(--spacing-sm);
  }

  .pinout-tool__sim-header {
    flex-wrap: wrap;
  }
}
</style>
