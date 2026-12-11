<script setup lang="ts">
import { computed, reactive } from "vue";
import { DeleteOutlined, DownloadOutlined, PlusOutlined } from "@ant-design/icons-vue";
import { message } from "ant-design-vue";
import ToolTips from "@/components/ToolTips.vue";
import { buildRackCsv, calcRack, type RackDevice } from "@/utils/Tools/low_voltage_utils";

interface DeviceRow extends RackDevice {
  id: string;
}

let uid = 0;
const devices = reactive<DeviceRow[]>([
  { id: String(uid++), name: "交换机", unit: 1, quantity: 1 },
]);

const result = computed(() => calcRack(devices));

const addDevice = () => {
  devices.push({ id: String(uid++), name: "", unit: 1, quantity: 1 });
};

const removeDevice = (id: string) => {
  const index = devices.findIndex((device) => device.id === id);
  if (index > -1) devices.splice(index, 1);
};

const selectedLabel = computed(() =>
  result.value.recommendedRack ? `${result.value.recommendedRack}U 机柜` : "需定制",
);

const exportCsv = () => {
  const csv = buildRackCsv(devices, result.value);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;

  const link = document.createElement("a");
  link.href = url;
  link.download = `机柜U数计算_${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  message.success("已导出 CSV 文件");
};
</script>

<template>
  <div class="rack-tool">
    <div class="content-card">
      <div class="card-header">
        <div class="section-title">设备清单</div>
        <a-button type="link" size="small" @click="addDevice">
          <template #icon>
            <PlusOutlined />
          </template>
          添加设备
        </a-button>
      </div>

      <div class="rack-tool__table">
        <div class="rack-tool__row rack-tool__row--head">
          <span>设备名称</span>
          <span>占用 U 数</span>
          <span>数量</span>
          <span></span>
        </div>
        <div v-for="device in devices" :key="device.id" class="rack-tool__row">
          <a-input v-model:value="device.name" placeholder="设备名称" />
          <a-input-number v-model:value="device.unit" :min="1" :max="20" class="rack-tool__number" />
          <a-input-number
            v-model:value="device.quantity"
            :min="1"
            :max="99"
            class="rack-tool__number"
          />
          <a-button type="link" size="small" danger @click="removeDevice(device.id)">
            <template #icon>
              <DeleteOutlined />
            </template>
          </a-button>
        </div>
      </div>

      <p v-if="devices.length === 0" class="rack-tool__empty">
        暂无设备，点击「添加设备」开始计算
      </p>
    </div>

    <div class="content-card">
      <div class="card-header">
        <div class="section-title">计算结果</div>
        <a-button type="link" size="small" @click="exportCsv">
          <template #icon>
            <DownloadOutlined />
          </template>
          导出 CSV
        </a-button>
      </div>
      <div class="rack-tool__summary">
        <div class="rack-tool__total">
          <div class="rack-tool__total-label">设备总占用</div>
          <div class="rack-tool__total-value">{{ result.totalUnits }} U</div>
        </div>
        <div class="rack-tool__grid">
          <div class="rack-tool__item">
            <div class="rack-tool__item-label">建议机柜规格</div>
            <div class="rack-tool__item-value">{{ selectedLabel }}</div>
          </div>
          <div class="rack-tool__item">
            <div class="rack-tool__item-label">剩余空间</div>
            <div class="rack-tool__item-value">
              {{ result.recommendedRack ? `${result.remainingUnits} U` : "—" }}
            </div>
          </div>
        </div>
      </div>
      <div v-if="result.recommendedRack" class="rack-tool__progress">
        <a-progress :percent="result.utilization" />
      </div>
      <p v-else class="rack-tool__note">
        设备总 U 数超过常见机柜规格（47U），建议使用定制机柜或分布式部署。
      </p>
    </div>

    <ToolTips :tips="[
      '建议机柜规格从 6U 到 47U 的常见规格中自动匹配',
      '按设备占用 U 数乘以数量统计总空间需求',
      '机柜选型还需预留散热、理线和扩展空间',
      '所有计算在浏览器本地完成，数据不会上传到服务器',
    ]" />
  </div>
</template>

<style scoped>
.rack-tool {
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

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: var(--spacing-md);
}

.card-header .section-title {
  margin-bottom: 0;
}

/* ===== 工具特有样式 ===== */

.rack-tool__table {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
}

.rack-tool__row {
  display: grid;
  grid-template-columns: 1fr 110px 100px 32px;
  align-items: center;
  gap: var(--spacing-sm);
}

.rack-tool__row--head {
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  padding: 0 var(--spacing-xs);
}

.rack-tool__number {
  width: 100%;
}

.rack-tool__empty {
  margin: var(--spacing-md) 0 0;
  font-size: var(--font-size-body-sm);
  color: var(--color-text-tertiary);
  text-align: center;
}

.rack-tool__summary {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-md);
}

.rack-tool__total {
  background: var(--color-bg-tool-display);
  border-radius: var(--radius-lg);
  padding: var(--spacing-lg);
  text-align: center;
}

.rack-tool__total-label {
  font-size: var(--font-size-caption);
  color: var(--color-text-secondary);
  margin-bottom: var(--spacing-xs);
}

.rack-tool__total-value {
  font-size: var(--font-size-h1);
  font-weight: var(--font-weight-bold);
  color: var(--color-primary);
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
}

.rack-tool__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--spacing-md);
}

.rack-tool__item {
  background: var(--color-bg-component);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
}

.rack-tool__item-label {
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  margin-bottom: var(--spacing-xs);
}

.rack-tool__item-value {
  font-size: var(--font-size-h4);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-title);
}

.rack-tool__progress {
  margin-top: var(--spacing-md);
}

.rack-tool__note {
  margin: 0;
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  line-height: var(--line-height-body);
}

@media (max-width: 767px) {
  .rack-tool__row {
    grid-template-columns: 1fr 84px 72px 28px;
  }

  .rack-tool__row--head {
    display: none;
  }

  .rack-tool__grid {
    grid-template-columns: 1fr;
  }
}
</style>
