const pad = (value: number) => String(value).padStart(2, "0");

/** 将毫秒时间戳格式化为本地时间 `YYYY-MM-DD HH:mm:ss` */
export default function formatDateTime(timestamp: number): string {
    const date = new Date(timestamp);
    return (
        `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
        ` ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    );
}
