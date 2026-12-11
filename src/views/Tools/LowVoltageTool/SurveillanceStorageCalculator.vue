<script setup lang="ts">
import { computed, reactive } from "vue";
import ToolTips from "@/components/ToolTips.vue";
import { calcSurveillance } from "@/utils/Tools/low_voltage_utils";

const config = reactive({
  cameraCount: 8,
  bitrateMbps: 4,
  days: 30,
  hoursPerDay: 24,
  diskCapacityTb: 4,
});

const result = computed(() => calcSurveillance(config));

const format = (value: number, digits = 2): string =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const summary = computed(() => ({
  perCameraDaily: `${format(result.value.perCameraDailyGb)} GB`,
  daily: `${format(result.value.dailyGb)} GB`,
  totalGb: `${format(result.value.totalGb)} GB`,
  totalTb: `${format(result.value.totalTb)} TB`,
  disks: `${result.value.disksNeeded} 块 × ${config.diskCapacityTb} TB`,
}));
</script>

<template>
  <div class="storage-tool">
    <div class="content-card">
      <div class="section-title">录像参数</div>
      <div class="storage-tool__form">
        <div class="storage-tool__field">
          <label class="section-label">摄像头数量</label>
          <a-input-number v-model:value="config.cameraCount" :min="1" :max="1000" class="storage-tool__number" />
        </div>
        <div class="storage-tool__field">
          <label class="section-label">单路码率（Mbps）</label>
          <a-input-number v-model:value="config.bitrateMbps" :min="0.1" :max="100" :step="0.5" class="storage-tool__number" />
        </div>
        <div class="storage-tool__field">
          <label class="section-label">录像天数</label>
          <a-input-number v-model:value="config.days" :min="1" :max="3650" class="storage-tool__number" />
        </div>
        <div class="storage-tool__field">
          <label class="section-label">每天录像时长（小时）</label>
          <a-input-number v-model:value="config.hoursPerDay" :min="1" :max="24" class="storage-tool__number" />
        </div>
        <div class="storage-tool__field">
          <label class="section-label">单块硬盘容量（TB）</label>
          <a-input-number v-model:value="config.diskCapacityTb" :min="1" :max="100" class="storage-tool__number" />
        </div>
      </div>
    </div>

    <div class="content-card">
      <div class="section-title">容量估算</div>
      <div class="storage-tool__total">
        <div class="storage-tool__total-label">所需硬盘</div>
        <div class="storage-tool__total-value">{{ summary.disks }}</div>
      </div>
      <div class="storage-tool__grid">
        <div class="storage-tool__item">
          <div class="storage-tool__item-label">单路每天容量</div>
          <div class="storage-tool__item-value">{{ summary.perCameraDaily }}</div>
        </div>
        <div class="storage-tool__item">
          <div class="storage-tool__item-label">全部每天容量</div>
          <div class="storage-tool__item-value">{{ summary.daily }}</div>
        </div>
        <div class="storage-tool__item">
          <div class="storage-tool__item-label">录像总容量</div>
          <div class="storage-tool__item-value">{{ summary.totalGb }}</div>
        </div>
        <div class="storage-tool__item">
          <div class="storage-tool__item-label">折合 TB</div>
          <div class="storage-tool__item-value">{{ summary.totalTb }}</div>
        </div>
      </div>
      <p class="storage-tool__note">
        按 1 TB = 1024 GB 换算，硬盘数量已向上取整；实际规划建议预留 10% 余量。
      </p>
    </div>

    <ToolTips :tips="[
      '容量公式：码率(Mbps) × 3600 × 时长(h) ÷ 8 ÷ 1024',
      '修改任意参数后结果会实时更新',
      '实际存储需求受编码方式、画面复杂度和移动侦测影响',
      '所有计算在浏览器本地完成，数据不会上传到服务器',
    ]" />
  </div>
</template>

<style scoped>
.storage-tool {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-lg);
}

/* ===== 统一样式规范 ===== */

.section-label {
  display: block;
  font-size: var(--font-size-body);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-title);
  margin-bottom: var(--spacing-sm);
}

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

.storage-tool__form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--spacing-md);
}

.storage-tool__field {
  min-width: 0;
}

.storage-tool__number {
  width: 100%;
}

.storage-tool__total {
  background: var(--color-bg-tool-display);
  border-radius: var(--radius-lg);
  padding: var(--spacing-lg);
  text-align: center;
  margin-bottom: var(--spacing-md);
}

.storage-tool__total-label {
  font-size: var(--font-size-caption);
  color: var(--color-text-secondary);
  margin-bottom: var(--spacing-xs);
}

.storage-tool__total-value {
  font-size: var(--font-size-h2);
  font-weight: var(--font-weight-bold);
  color: var(--color-primary);
}

.storage-tool__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--spacing-md);
}

.storage-tool__item {
  background: var(--color-bg-component);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
}

.storage-tool__item-label {
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  margin-bottom: var(--spacing-xs);
}

.storage-tool__item-value {
  font-size: var(--font-size-h4);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-title);
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
}

.storage-tool__note {
  margin: var(--spacing-md) 0 0;
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  line-height: var(--line-height-body);
}

@media (max-width: 767px) {
  .storage-tool__form,
  .storage-tool__grid {
    grid-template-columns: 1fr;
  }
}
</style>
