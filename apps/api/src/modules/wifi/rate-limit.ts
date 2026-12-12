// Limitador de ventana fija en memoria para el endpoint RADIUS (M70). Por instancia: sirve contra fuerza bruta
// y ráfagas; el borde de red añade el límite global. El mapa está acotado para que un atacante no agote memoria.
export class FixedWindowLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {}

  /** Cuenta un intento. Devuelve false cuando la clave superó el máximo en la ventana actual. */
  allow(key: string, now = Date.now()): boolean {
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      if (this.hits.size >= this.maxKeys) this.evict(now);
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= this.max;
  }

  /** Segundos hasta que la clave vuelve a aceptar intentos (mínimo 1). */
  retryAfterSeconds(key: string, now = Date.now()): number {
    const entry = this.hits.get(key);
    return entry ? Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) : 1;
  }

  reset(): void {
    this.hits.clear();
  }

  private evict(now: number): void {
    for (const [k, v] of this.hits) if (v.resetAt <= now) this.hits.delete(k);
    if (this.hits.size >= this.maxKeys) this.hits.clear();
  }
}

/** Por copropiedad: tope de solicitudes de cualquier NAS (protege la base de datos de ráfagas). */
export const radiusCopropertyLimiter = new FixedWindowLimiter(600, 60_000);
/** Por copropiedad y usuario: intentos de contraseña (fuerza bruta contra un login de residente). */
export const radiusUserLimiter = new FixedWindowLimiter(10, 5 * 60_000);
