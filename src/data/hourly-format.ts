/**
 * El formateo de la hora del pronóstico, aparte del componente para poder
 * probarlo: los `.vue` quedan fuera de la cobertura de Sonar.
 *
 * `HourlyForecast` formatea cada hora en la zona horaria del lugar del
 * pronóstico cuando se la pasan (vue-libvasak#128, follow-up de
 * vasak-desktop#357): así la etiqueta muestra la hora del lugar sin importar la
 * zona de la máquina ni su salto de horario de verano, que antes corría una
 * etiqueta en el borde del salto. Sin zona del lugar, se formatea en la de la
 * máquina, como antes.
 *
 * Con una zona del lugar, `time` tiene que ser un instante absoluto —un `Date`
 * o un texto con desfase («…T22:00+09:00») o `Z`—: un texto de pared sin zona
 * se lee en la de la máquina, y la etiqueta saldría corrida.
 */

export interface HourFormatOptions {
	/** El idioma, como en `ClockDisplay`. */
	locale?: string;
	/** Forzar 12 o 24 horas. Sin esto, lo que diga el idioma. */
	hour12?: boolean;
	/**
	 * La zona del lugar del pronóstico: un nombre IANA («America/New_York») o un
	 * identificador de desfase («+09:00»). Tiene prioridad sobre `utcOffsetSeconds`.
	 */
	timeZone?: string;
	/**
	 * El desfase UTC del lugar en segundos, como lo da Open-Meteo
	 * (`utc_offset_seconds`). Se usa si no hay `timeZone`.
	 */
	utcOffsetSeconds?: number;
}

/** Si el ciclo del idioma es de 12 horas, salvo que `hour12` lo fuerce. */
export function isTwelveHour(locale?: string, hour12?: boolean): boolean {
	if (hour12 !== undefined) return hour12;
	const cycle = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
	return cycle === 'h11' || cycle === 'h12';
}

/**
 * Un desfase en segundos como identificador de zona «+HH:MM»/«−HH:MM», que
 * `Intl.DateTimeFormat` acepta como `timeZone`. `undefined` si no es un número
 * finito. Se redondea al minuto: ninguna zona real tiene un desfase con segundos.
 */
export function offsetSecondsToTimeZone(seconds?: number): string | undefined {
	if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return undefined;
	const sign = seconds < 0 ? '-' : '+';
	const minutes = Math.round(Math.abs(seconds) / 60);
	const pad = (value: number) => String(value).padStart(2, '0');
	return `${sign}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** La zona a usar: `timeZone` si lo hay, si no el desfase, si no la de la máquina. */
export function resolveTimeZone(options: HourFormatOptions): string | undefined {
	return options.timeZone ?? offsetSecondsToTimeZone(options.utcOffsetSeconds);
}

/** La fecha de una hora del pronóstico, o `null` si no es una fecha válida. */
export function toForecastDate(value: Date | string): Date | null {
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * El formateador de la hora, armado una vez para toda la lista. Con 24 horas,
 * «22:00»; con 12, «10 p. m.»: «10:00 p. m.» no entra en la columna de 48 px y
 * los minutos de una hora en punto no dicen nada.
 */
export function hourFormatter(options: HourFormatOptions = {}): Intl.DateTimeFormat {
	const timeZone = resolveTimeZone(options);
	return new Intl.DateTimeFormat(
		options.locale,
		isTwelveHour(options.locale, options.hour12)
			? { timeZone, hour: 'numeric', hour12: true }
			: { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }
	);
}

/** La etiqueta de una hora con el formateador dado, o «» si la fecha no vale. */
export function formatForecastHour(value: Date | string, formatter: Intl.DateTimeFormat): string {
	const date = toForecastDate(value);
	return date ? formatter.format(date) : '';
}

/** La etiqueta de una hora en una sola llamada; práctico para probar. */
export function hourLabel(value: Date | string, options: HourFormatOptions = {}): string {
	return formatForecastHour(value, hourFormatter(options));
}
