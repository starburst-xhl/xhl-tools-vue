<script setup lang="ts">
import { computed, ref } from "vue";
import ToolTips from "@/components/ToolTips.vue";
import { copyToClipboard } from "@/utils/clipboard_utils";
import { calcSubnet, ipToString, parseIpv4 } from "@/utils/Tools/low_voltage_utils";

const ipInput = ref("192.168.1.10");
const prefix = ref(24);

const prefixOptions = Array.from({ length: 33 }, (_, index) => ({
  value: index,
  label: `/${index}  (${ipToString(index === 0 ? 0 : (0xffffffff << (32 - index)) >>> 0)})`,
}));

const result = computed(() => calcSubnet(ipInput.value, prefix.value));
const isValidIp = computed(() => parseIpv4(ipInput.value) !== null);

interface ResultItem {
  key: string;
  label: string;
  value: string;
}

const resultItems = computed<ResultItem[]>(() => {
  const data = result.value;
  if (!data) return [];

  return [
    { key: "cidr", label: "CIDR 表示", value: data.cidr },
    { key: "mask", label: "子网掩码", value: data.subnetMask },
    { key: "network", label: "网络地址", value: data.networkAddress },
    { key: "broadcast", label: "广播地址", value: data.broadcastAddress },
    { key: "range", label: "可用主机范围", value: `${data.firstUsable} ~ ${data.lastUsable}` },
    { key: "hosts", label: "可用主机数", value: String(data.usableHosts) },
    { key: "total", label: "地址总数", value: String(data.totalAddresses) },
  ];
});

const copyResult = async (item: ResultItem) => {
  await copyToClipboard(item.value, `${item.label}已复制`);
};
</script>

<template>
  <div class="subnet-tool">
    <div class="content-card">
      <div class="section-title">网络参数</div>
      <div class="subnet-tool__form">
        <div class="subnet-tool__field">
          <label class="section-label">IPv4 地址</label>
          <a-input
            v-model:value="ipInput"
            placeholder="例如 192.168.1.10"
            class="subnet-tool__input"
          />
        </div>
        <div class="subnet-tool__field">
          <label class="section-label">子网前缀</label>
          <a-select v-model:value="prefix" :options="prefixOptions" class="subnet-tool__select" />
        </div>
      </div>
      <p v-if="!isValidIp" class="subnet-tool__error">
        请输入合法的 IPv4 地址，格式如 192.168.1.10
      </p>
    </div>

    <div v-if="resultItems.length" class="content-card">
      <div class="section-title">计算结果</div>
      <div class="subnet-tool__grid">
        <div
          v-for="item in resultItems"
          :key="item.key"
          class="subnet-tool__item"
          @click="copyResult(item)"
        >
          <div class="subnet-tool__item-label">{{ item.label }}</div>
          <div class="subnet-tool__item-value">{{ item.value }}</div>
        </div>
      </div>
      <p class="subnet-tool__note">点击任意结果即可复制</p>
    </div>

    <ToolTips :tips="[
      '支持 /0 到 /32 全范围子网前缀计算',
      '自动计算网络地址、广播地址和可用主机范围',
      '/31 按点对点链路计算，两个地址均视为可用',
      '所有计算在浏览器本地完成，数据不会上传到服务器',
    ]" />
  </div>
</template>

<style scoped>
.subnet-tool {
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

.subnet-tool__form {
  display: grid;
  grid-template-columns: 1fr 220px;
  gap: var(--spacing-md);
}

.subnet-tool__field {
  min-width: 0;
}

.subnet-tool__input,
.subnet-tool__select {
  width: 100%;
}

.subnet-tool__input {
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
}

.subnet-tool__error {
  margin: var(--spacing-md) 0 0;
  font-size: var(--font-size-caption);
  color: var(--color-error);
}

.subnet-tool__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--spacing-md);
}

.subnet-tool__item {
  background: var(--color-bg-component);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
  padding: var(--spacing-md);
  cursor: pointer;
  transition: var(--transition-fast);
}

.subnet-tool__item:hover {
  border-color: var(--color-primary);
  background: var(--color-primary-bg);
}

.subnet-tool__item-label {
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
  margin-bottom: var(--spacing-xs);
}

.subnet-tool__item-value {
  font-size: var(--font-size-body);
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  color: var(--color-text-primary);
  font-weight: var(--font-weight-medium);
  word-break: break-all;
}

.subnet-tool__note {
  margin: var(--spacing-md) 0 0;
  font-size: var(--font-size-caption);
  color: var(--color-text-tertiary);
}

@media (max-width: 767px) {
  .subnet-tool__form {
    grid-template-columns: 1fr;
  }

  .subnet-tool__grid {
    grid-template-columns: 1fr;
  }
}
</style>
