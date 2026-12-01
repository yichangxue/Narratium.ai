/**
 * 登录/注册限速（内存滑动窗口）。
 *
 * 为什么需要：`server/` 是给自用的小云服务器准备的，一旦放到公网，`/api/login` 就是
 * 最容易被暴力破解的入口。没有限速的话，攻击者可以无限次尝试口令。
 *
 * 设计取舍：
 * - **内存实现**：单进程 + 自用规模，不值得为限速引入 Redis。进程重启后计数清零，
 *   这在这种场景下可以接受（攻击者拿不到"重启即清零"的控制权）。
 * - **按 IP 计数**（可选叠加用户名）：单纯按用户名计数的攻击者可以换用户名绕过；
 *   单纯按 IP 会被分布式绕过，但自用场景先挡住脚本化的单点爆破就够了。
 * - **失败才计数**：正常登录不该被自己人挤掉。
 *
 * 环境变量（默认值面向自用，放宽了也够挡脚本）：
 *   LOGIN_MAX_FAILURES  默认 10
 *   LOGIN_WINDOW_MS     默认 5 分钟
 *   REGISTER_MAX        默认 20（每窗口每个 IP）
 */

const DEFAULTS = {
  loginMaxFailures: Number(process.env.LOGIN_MAX_FAILURES || 10),
  loginWindowMs: Number(process.env.LOGIN_WINDOW_MS || 5 * 60_000),
  registerMax: Number(process.env.REGISTER_MAX || 20),
};

export class RateLimiter {
  constructor({ loginMaxFailures, loginWindowMs, registerMax } = {}) {
    this.loginMaxFailures = loginMaxFailures ?? DEFAULTS.loginMaxFailures;
    this.loginWindowMs = loginWindowMs ?? DEFAULTS.loginWindowMs;
    this.registerMax = registerMax ?? DEFAULTS.registerMax;
    /** @type {Map<string, number[]>} key -> 失败时间戳 */
    this.loginFailures = new Map();
    /** @type {Map<string, number[]>} */
    this.registrations = new Map();
  }

  #prune(map, key, windowMs, now) {
    const stamps = (map.get(key) || []).filter((t) => now - t < windowMs);
    if (stamps.length === 0) map.delete(key);
    else map.set(key, stamps);
    return stamps;
  }

  /** 返回剩余可尝试次数；0 表示已被限流。 */
  loginAllowed(ip) {
    if (this.loginMaxFailures <= 0) return { allowed: true, retryAfterMs: 0 };
    const now = Date.now();
    const stamps = this.#prune(this.loginFailures, ip, this.loginWindowMs, now);
    if (stamps.length < this.loginMaxFailures) return { allowed: true, retryAfterMs: 0 };
    const oldest = stamps[0];
    return { allowed: false, retryAfterMs: Math.max(0, this.loginWindowMs - (now - oldest)) };
  }

  recordLoginFailure(ip) {
    if (this.loginMaxFailures <= 0) return;
    const now = Date.now();
    const stamps = this.#prune(this.loginFailures, ip, this.loginWindowMs, now);
    stamps.push(now);
    this.loginFailures.set(ip, stamps);
  }

  /** 登录成功清空该 IP 的失败计数——成功本身证明它不是爆破来源。 */
  recordLoginSuccess(ip) {
    this.loginFailures.delete(ip);
  }

  registerAllowed(ip) {
    if (this.registerMax <= 0) return { allowed: true, retryAfterMs: 0 };
    const now = Date.now();
    const stamps = this.#prune(this.registrations, ip, this.loginWindowMs, now);
    if (stamps.length < this.registerMax) return { allowed: true, retryAfterMs: 0 };
    const oldest = stamps[0];
    return { allowed: false, retryAfterMs: Math.max(0, this.loginWindowMs - (now - oldest)) };
  }

  recordRegistration(ip) {
    if (this.registerMax <= 0) return;
    const now = Date.now();
    const stamps = this.#prune(this.registrations, ip, this.loginWindowMs, now);
    stamps.push(now);
    this.registrations.set(ip, stamps);
  }
}
