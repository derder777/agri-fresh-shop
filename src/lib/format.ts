export const formatPrice = (value: number) => `¥${Number(value).toFixed(2)}`;

export const formatDateTime = (iso: string) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatOrderNo = (id: string) =>
  `#${id.replace(/-/g, '').slice(-8).toUpperCase()}`;

export const formatPhone = (phone: string) =>
  phone.length === 11 ? `${phone.slice(0, 3)}****${phone.slice(7)}` : phone;