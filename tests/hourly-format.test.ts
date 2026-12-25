/**
 * La hora del pronóstico en la zona del lugar (vue-libvasak#128, follow-up de
 * vasak-desktop#357).
 *
 * La máquina se fija en Nueva York (UTC−5 / UTC−4 con horario de verano): una
 * zona con salto de horario y distinta de los lugares que se prueban (Tokio,
 * Honolulu, India), para que la hora del lugar se note y se ejerza el borde del
 * salto de la máquina, que con el formateo viejo corría la etiqueta.
 */

process.env.TZ = 'America/New_York';

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mount, type VueWrapper } from '@vue/test-utils';
import HourlyForecast from '../src/data/HourlyForecast.vue';
import {
	formatForecastHour,
	hourFormatter,
	hourLabel,
	isTwelveHour,
	offsetSecondsToTimeZone,
	resolveTimeZone,
	toForecastDate,
} from '../src/data/hourly-format';
import { olvidarTodo, vaciarElCatalogo } from './dobles';

const TOKYO = { timeZone: '+09:00', hour12: false } as const;
const HONOLULU = { timeZone: '-10:00', hour12: false } as const;

const views: VueWrapper[] = [];
function render<T>(component: T, options: Record<string, unknown> = {}) {
	// biome-ignore lint/suspicious/noExplicitAny: el tipo del componente lo decide quien llama.
	const view = mount(component as any, options);
	views.push(view);
	return view;
}

beforeEach(() => {
	// Otros archivos de la suite fijan su propia zona: acá se vuelve a la de Nueva York.
	process.env.TZ = 'America/New_York';
	olvidarTodo();
});
afterEach(() => {
	for (const view of views.splice(0)) view.unmount();
	vaciarElCatalogo();
	document.body.innerHTML = '';
});

describe('la hora en la zona del lugar', () => {
	test('la máquina está en Nueva York: la hora de pared local no es la del lugar', () => {
		const instant = new Date('2026-06-15T13:00:00Z');

		expect(instant.getHours()).toBe(9);
	});

	test('con el desfase de Tokio, la etiqueta es la hora de Tokio y no la de la máquina', () => {
		const instant = new Date('2026-06-15T13:00:00Z');

		expect(hourLabel(instant, TOKYO)).toBe('22:00');
		expect(hourLabel(instant, { hour12: false })).toBe('09:00');
	});

	test('con el desfase de Honolulu, la etiqueta es la hora de Honolulu', () => {
		const instant = new Date('2026-06-15T13:00:00Z');

		expect(hourLabel(instant, HONOLULU)).toBe('03:00');
	});

	test('un instante en texto con desfase o con Z da la misma hora del lugar', () => {
		expect(hourLabel('2026-06-15T22:00+09:00', TOKYO)).toBe('22:00');
		expect(hourLabel('2026-06-15T13:00:00Z', TOKYO)).toBe('22:00');
		expect(hourLabel('2026-06-15T03:00-10:00', HONOLULU)).toBe('03:00');
	});

	test('utcOffsetSeconds (Open-Meteo) formatea igual que el identificador de desfase', () => {
		const instant = new Date('2026-06-15T13:00:00Z');

		expect(hourLabel(instant, { utcOffsetSeconds: 32400, hour12: false })).toBe('22:00');
		expect(hourLabel(instant, { utcOffsetSeconds: -36000, hour12: false })).toBe('03:00');
		expect(hourLabel(instant, { utcOffsetSeconds: 19800, hour12: false })).toBe('18:30');
	});

	test('un nombre IANA también vale como zona del lugar', () => {
		expect(hourLabel(new Date('2026-06-15T13:00:00Z'), { timeZone: 'Asia/Tokyo', hour12: false })).toBe('22:00');
	});

	test('con 12 horas, la hora del lugar sale en 12 horas', () => {
		const label = hourLabel(new Date('2026-06-15T13:00:00Z'), { timeZone: '+09:00', locale: 'en-US' });

		expect(label).toMatch(/^10\sPM$/);
	});

	test('timeZone tiene prioridad sobre utcOffsetSeconds', () => {
		const instant = new Date('2026-06-15T13:00:00Z');

		expect(hourLabel(instant, { timeZone: '+09:00', utcOffsetSeconds: -36000, hour12: false })).toBe('22:00');
		expect(resolveTimeZone({ timeZone: '+09:00', utcOffsetSeconds: -36000 })).toBe('+09:00');
	});

	test('sin zona del lugar formatea en la de la máquina, como antes', () => {
		const instant = new Date('2026-06-15T13:00:00Z');

		expect(hourLabel(instant, { hour12: false })).toBe('09:00');
		expect(hourLabel(instant, { utcOffsetSeconds: Number.NaN, hour12: false })).toBe('09:00');
		expect(resolveTimeZone({})).toBeUndefined();
	});
});

describe('el cruce de la medianoche', () => {
	test('un lugar adelantado ya pasó la medianoche mientras la máquina sigue en el día anterior', () => {
		const instant = new Date('2026-06-15T15:30:00Z'); // Tokio 00:30 del 16; Nueva York 11:30 del 15

		expect(instant.getDate()).toBe(15);
		expect(hourLabel(instant, TOKYO)).toBe('00:30');
		expect(hourLabel(instant, { hour12: false })).toBe('11:30');
	});

	test('un lugar atrasado sigue en el día anterior mientras la máquina ya cruzó la medianoche', () => {
		const instant = new Date('2026-06-16T05:30:00Z'); // Honolulu 19:30 del 15; Nueva York 01:30 del 16

		expect(instant.getDate()).toBe(16);
		expect(hourLabel(instant, HONOLULU)).toBe('19:30');
		expect(hourLabel(instant, { hour12: false })).toBe('01:30');
	});

	test('las 24:00 no aparecen: la medianoche del lugar es 00:00', () => {
		expect(hourLabel(new Date('2026-06-15T15:00:00Z'), TOKYO)).toBe('00:00');
	});
});

describe('el salto de horario de verano de la máquina', () => {
	// Nueva York salta a las 07:00Z del 8 de marzo de 2026 (02:00 EST pasa a 03:00 EDT).
	const jump = Date.UTC(2026, 2, 8, 7, 0);

	test('un lugar sin horario de verano mantiene su hora de pared antes, en y después del salto', () => {
		const labels = [-90, -30, 0, 30, 90].map((minutes) => hourLabel(new Date(jump + minutes * 60_000), TOKYO));

		expect(labels).toEqual(['14:30', '15:30', '16:00', '16:30', '17:30']);
	});

	test('cada hora seguida del lugar avanza de a una, sin repetirse ni saltearse en el salto de la máquina', () => {
		const labels = Array.from({ length: 6 }, (_, index) => hourLabel(new Date(jump + (index - 2) * 3_600_000), TOKYO));

		expect(labels).toEqual(['14:00', '15:00', '16:00', '17:00', '18:00', '19:00']);
	});

	test('la máquina sí salta: la misma hora sin zona del lugar se corre', () => {
		const before = hourLabel(new Date(jump - 30 * 60_000), { hour12: false });
		const after = hourLabel(new Date(jump + 30 * 60_000), { hour12: false });

		expect([before, after]).toEqual(['01:30', '03:30']);
	});
});

describe('offsetSecondsToTimeZone', () => {
	test('un desfase positivo, negativo y cero', () => {
		expect(offsetSecondsToTimeZone(32400)).toBe('+09:00');
		expect(offsetSecondsToTimeZone(-36000)).toBe('-10:00');
		expect(offsetSecondsToTimeZone(0)).toBe('+00:00');
	});

	test('medias horas y cuartos de hora', () => {
		expect(offsetSecondsToTimeZone(19800)).toBe('+05:30');
		expect(offsetSecondsToTimeZone(20700)).toBe('+05:45');
		expect(offsetSecondsToTimeZone(-12600)).toBe('-03:30');
	});

	test('se redondea al minuto', () => {
		expect(offsetSecondsToTimeZone(32429)).toBe('+09:00');
		expect(offsetSecondsToTimeZone(32431)).toBe('+09:01');
	});

	test('lo que no es un número finito no da zona', () => {
		expect(offsetSecondsToTimeZone(Number.NaN)).toBeUndefined();
		expect(offsetSecondsToTimeZone(undefined)).toBeUndefined();
		expect(offsetSecondsToTimeZone(Number.POSITIVE_INFINITY)).toBeUndefined();
	});
});

describe('isTwelveHour', () => {
	test('en-US siempre es de 12 horas', () => {
		expect(isTwelveHour('en-US')).toBe(true);
	});

	test('sin hour12 manda el ciclo que dice Intl para el idioma, sea cual sea el ICU', () => {
		for (const locale of ['en-US', 'en-GB', 'de-DE', 'es-ES', 'fr-FR']) {
			const cycle = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;
			expect(isTwelveHour(locale)).toBe(cycle === 'h11' || cycle === 'h12');
		}
	});

	test('hour12 forzado gana sobre el idioma', () => {
		expect(isTwelveHour('es-ES', true)).toBe(true);
		expect(isTwelveHour('en-US', false)).toBe(false);
	});
});

describe('toForecastDate y formatForecastHour', () => {
	test('un texto válido es una fecha, y un Date pasa tal cual', () => {
		const date = new Date('2026-06-15T13:00:00Z');

		expect(toForecastDate('2026-06-15T13:00:00Z')?.getTime()).toBe(date.getTime());
		expect(toForecastDate(date)).toBe(date);
	});

	test('una fecha inválida es null y la etiqueta queda vacía, sin romper', () => {
		expect(toForecastDate('no es una fecha')).toBeNull();
		expect(toForecastDate(new Date(Number.NaN))).toBeNull();
		expect(formatForecastHour('no es una fecha', hourFormatter(TOKYO))).toBe('');
		expect(hourLabel(new Date(Number.NaN), TOKYO)).toBe('');
	});

	test('un mismo formateador sirve para toda la lista', () => {
		const formatter = hourFormatter(TOKYO);

		expect(formatForecastHour(new Date('2026-06-15T13:00:00Z'), formatter)).toBe('22:00');
		expect(formatForecastHour(new Date('2026-06-15T14:00:00Z'), formatter)).toBe('23:00');
	});
});

describe('el componente con la zona del lugar', () => {
	const at = (iso: string) => ({ time: new Date(iso), icon: 'weather-clear', temperature: 20, description: 'Despejado' });
	const hours = [at('2026-06-15T13:00:00Z'), at('2026-06-15T15:30:00Z')];
	const base = { hours, hour12: false };

	test('con utcOffsetSeconds muestra la hora del lugar en la etiqueta y en el nombre accesible', () => {
		const view = render(HourlyForecast, { props: { ...base, layout: 'strip', utcOffsetSeconds: 32400 } });
		const items = view.findAll('li');

		expect(items[0]?.get('span').text()).toBe('22:00');
		expect(items[0]?.attributes('aria-label')).toBe('22:00, Despejado, 20°');
		expect(items[1]?.get('span').text()).toBe('00:30');
	});

	test('con timeZone muestra la hora del lugar, también atrasado', () => {
		const view = render(HourlyForecast, { props: { ...base, layout: 'strip', timeZone: '-10:00' } });
		const items = view.findAll('li');

		expect(items[0]?.get('span').text()).toBe('03:00');
		expect(items[1]?.get('span').text()).toBe('05:30');
	});

	test('timeZone gana sobre utcOffsetSeconds en el componente', () => {
		const view = render(HourlyForecast, { props: { ...base, timeZone: '+09:00', utcOffsetSeconds: -36000 } });

		expect(view.findAll('li')[0]?.get('span').text()).toBe('22:00');
	});

	test('sin las props muestra la hora de la máquina, como antes', () => {
		const view = render(HourlyForecast, { props: base });
		const items = view.findAll('li');

		expect(items[0]?.get('span').text()).toBe('09:00');
		expect(items[0]?.attributes('aria-label')).toBe('09:00, Despejado, 20°');
		expect(items[1]?.get('span').text()).toBe('11:30');
	});

	test('una hora inválida no rompe la lista: su etiqueta queda vacía', () => {
		const view = render(HourlyForecast, {
			props: { hours: [{ time: 'basura', icon: 'weather-clear', temperature: 3 }], hour12: false, utcOffsetSeconds: 32400 },
		});

		expect(view.findAll('li')).toHaveLength(1);
		expect(view.get('li span').text()).toBe('');
	});
});
