/**
 * El diálogo modal, montado.
 *
 * Venían tres bases distintas para lo mismo: el juego de seis piezas de
 * vasak-file-manager, el `ModalDialog` de vasak-settings y el `ModalBase` de
 * vasak-store. Un diálogo interrumpe lo que la persona está haciendo, así que
 * se abría, se cerraba y se enfocaba distinto según la aplicación.
 *
 * Lo que se comprueba acá es sobre todo **la promesa del `aria-modal`**. El
 * juego de seis piezas la declaraba sin cumplirla: el foco nunca entraba al
 * diálogo, el Tab seguía recorriendo lo que quedó detrás del velo —invisible
 * pero alcanzable— y al cerrar no volvía a ningún lado. `ModalBase` sí ponía el
 * foco adentro, y de ahí se tomó.
 */

import { afterEach, describe, expect, test } from 'bun:test';
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import Dialog from '../src/dialog/Dialog.vue';
import DialogContent from '../src/dialog/DialogContent.vue';
import DialogDescription from '../src/dialog/DialogDescription.vue';
import DialogFooter from '../src/dialog/DialogFooter.vue';
import DialogTitle from '../src/dialog/DialogTitle.vue';

/**
 * Las vistas montadas, para desmontarlas pase lo que pase.
 *
 * Si una aserción falla, lo que venga después en la prueba no corre: un
 * `unmount` al final se saltea y la vista queda viva, con su oyente de teclado
 * puesto. La siguiente prueba manda un Escape y cierra **el diálogo anterior**.
 * Por eso la limpieza no vive al final de cada prueba sino acá.
 */
const vistas = new Set<{ unmount: () => void }>();

/**
 * Un diálogo con un botón de afuera —el que lo abre— y dos adentro.
 *
 * El de afuera importa: es a lo que el foco tiene que volver al cerrar, y sin
 * él la prueba no podría distinguir «volvió» de «se quedó en el `body`».
 */
function armar(
	opciones: {
		titulo?: boolean;
		descripcion?: boolean;
		clase?: string;
		desdeAbierto?: boolean;
		extra?: Record<string, unknown>;
	} = {}
) {
	const abierto = ref(opciones.desdeAbierto === true);
	/** Cuántas veces se pidió cambiar `open`. Delata que una tecla se atienda dos veces. */
	let cierres = 0;
	const vista = mount(
		defineComponent({
			setup() {
				return () => [
					h('button', { class: 'abridor', onClick: () => (abierto.value = true) }, 'Abrir'),
					h(
						Dialog,
						{
							open: abierto.value,
							'onUpdate:open': (v: boolean) => {
								cierres += 1;
								abierto.value = v;
							},
						},
						() =>
							h(DialogContent, { class: opciones.clase, ...opciones.extra }, () => [
								opciones.titulo === false ? null : h(DialogTitle, () => 'Borrar el archivo'),
								opciones.descripcion === false
									? null
									: h(DialogDescription, () => 'Esto no se puede deshacer'),
								h(DialogFooter, () => [
									h('button', { class: 'cancelar' }, 'Cancelar'),
									h('button', { class: 'borrar' }, 'Borrar'),
								]),
							])
					),
				];
			},
		}),
		{ attachTo: document.body }
	);
	vistas.add(vista);
	return { vista, abierto, cuantosCierres: () => cierres };
}

const elPanel = () => document.body.querySelector<HTMLElement>('[role="dialog"]');

/**
 * El `body` queda limpio entre prueba y prueba.
 *
 * El diálogo se teletransporta al `body`, así que no lo limpia el desmontaje de
 * la vista. Sin esto, una prueba que falla deja su panel puesto y la siguiente
 * encuentra **ése** al preguntar por `[role="dialog"]`: falla también, por algo
 * que no tiene nada que ver. Se vio saboteando — un solo sabotaje hacía caer
 * tres pruebas, y dos de las tres no tenían nada roto.
 */
afterEach(() => {
	for (const vista of vistas) vista.unmount();
	vistas.clear();

	for (const suelto of document.body.querySelectorAll('[role="dialog"]')) {
		suelto.parentElement?.remove();
	}
	for (const suelto of document.body.querySelectorAll('.abridor-de-afuera')) {
		suelto.remove();
	}
});

async function abrir(vista: ReturnType<typeof armar>['vista']) {
	await vista.find('.abridor').trigger('click');
	await nextTick();
	await nextTick();
}

/** Una tecla que nadie de adentro oye: llega por la red de seguridad. */
function teclear(key: string, extra: Partial<KeyboardEventInit> = {}) {
	document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }));
}

/** Una tecla escrita con el foco adentro, que es el camino normal. */
function teclearDentro(key: string, extra: Partial<KeyboardEventInit> = {}) {
	elPanel()?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }));
}

describe('el diálogo', () => {
	test('no está en el documento hasta que se abre', async () => {
		const { vista } = armar();

		expect(elPanel()).toBeNull();
		await abrir(vista);
		expect(elPanel()).not.toBeNull();
	});

	test('el foco entra al panel, no al primer botón', async () => {
		// Al panel para que un lector de pantalla lea el título y la
		// descripción antes que la primera acción.
		const { vista } = armar();
		await abrir(vista);

		expect(document.activeElement).toBe(elPanel());
	});

	test('y al cerrar vuelve a lo que estaba enfocado antes', async () => {
		// Sin esto, cerrar deja el foco en el `body` y el teclado empieza de
		// nuevo desde arriba de la página.
		const { vista } = armar();
		const abridor = vista.find('.abridor').element as HTMLElement;
		abridor.focus();

		await abrir(vista);
		expect(document.activeElement).toBe(elPanel());

		teclear('Escape');
		await nextTick();
		await nextTick();

		expect(document.activeElement).toBe(abridor);
	});

	test('Escape lo cierra', async () => {
		const { vista, abierto } = armar();
		await abrir(vista);

		teclear('Escape');
		await nextTick();

		expect(abierto.value).toBe(false);
	});

	test('el clic en el velo lo cierra, y el de adentro no', async () => {
		const { vista, abierto } = armar();
		await abrir(vista);

		// El panel está dentro del velo: un clic ahí no tiene que cerrar.
		elPanel()?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await nextTick();
		expect(abierto.value).toBe(true);

		const velo = elPanel()?.parentElement as HTMLElement;
		velo.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await nextTick();
		expect(abierto.value).toBe(false);
	});

	test('montado ya abierto también se enfoca y oye el teclado', async () => {
		// `watch` no corre para el valor inicial: sin pedirle la primera pasada,
		// un diálogo que arranca abierto —una vista que empieza preguntando
		// algo— no recibía el foco y ni Escape ni el Tab hacían nada.
		const { abierto } = armar({ desdeAbierto: true });
		await nextTick();
		await nextTick();

		expect(elPanel()).not.toBeNull();
		expect(document.activeElement).toBe(elPanel());

		teclear('Escape');
		await nextTick();
		expect(abierto.value).toBe(false);
	});
});

describe('el teclado no se escapa del diálogo', () => {
	test('Tab desde el último vuelve al primero', async () => {
		// Es la promesa del `aria-modal`: lo de atrás no existe. Sin esto el Tab
		// sigue recorriendo lo que quedó detrás del velo.
		const { vista } = armar();
		await abrir(vista);

		const borrar = document.body.querySelector<HTMLElement>('.borrar');
		const cancelar = document.body.querySelector<HTMLElement>('.cancelar');
		borrar?.focus();

		teclearDentro('Tab');
		await nextTick();

		expect(document.activeElement).toBe(cancelar);
	});

	test('y Shift+Tab desde el primero va al último', async () => {
		const { vista } = armar();
		await abrir(vista);

		const borrar = document.body.querySelector<HTMLElement>('.borrar');
		const cancelar = document.body.querySelector<HTMLElement>('.cancelar');
		cancelar?.focus();

		teclearDentro('Tab', { shiftKey: true });
		await nextTick();

		expect(document.activeElement).toBe(borrar);
	});

	test('una tecla de adentro se atiende una sola vez', async () => {
		// El velo la oye por burbujeo y el documento también. La guarda de la
		// red de seguridad es lo único que evita cerrar dos veces: sin ella
		// `update:open` sale duplicado, que es el error de reenviar un evento
		// sin darse cuenta de que ya lo oía alguien más.
		const { vista, cuantosCierres } = armar();
		await abrir(vista);

		teclearDentro('Escape');
		await nextTick();

		expect(cuantosCierres()).toBe(1);
	});

	test('y si el foco se escapó, Escape sigue cerrando', async () => {
		// Pasa de verdad: un botón que se deshabilita por lo que acaba de hacer
		// deja el foco en el `body`, y desde ahí nada llega al velo.
		const { vista, abierto } = armar();
		await abrir(vista);
		(document.body as HTMLElement).focus();

		teclear('Escape');
		await nextTick();

		expect(abierto.value).toBe(false);
	});
});

describe('lo que un lector de pantalla oye', () => {
	test('el título nombra al diálogo', async () => {
		// Sin el `aria-labelledby` se anuncia «diálogo» y nada más: quien no ve
		// la pantalla no sabe qué le están preguntando.
		const { vista } = armar();
		await abrir(vista);

		const id = elPanel()?.getAttribute('aria-labelledby');
		expect(id).toBeTruthy();
		expect(document.getElementById(id as string)?.textContent).toBe('Borrar el archivo');
	});

	test('y sin título no se inventa una referencia colgada', async () => {
		// Un `aria-labelledby` que apunta a un `id` inexistente es peor que no
		// tenerlo: el lector no dice nada y nadie se entera.
		const { vista } = armar({ titulo: false });
		await abrir(vista);

		expect(elPanel()?.hasAttribute('aria-labelledby')).toBe(false);
	});

	test('la descripción describe al diálogo sin que nadie la cablee', async () => {
		const { vista } = armar();
		await abrir(vista);

		const id = elPanel()?.getAttribute('aria-describedby');
		expect(id).toBeTruthy();
		expect(document.getElementById(id as string)?.textContent).toBe('Esto no se puede deshacer');
	});

	test('y sin descripción no se inventa una referencia colgada', async () => {
		const { vista } = armar({ descripcion: false });
		await abrir(vista);

		expect(elPanel()?.hasAttribute('aria-describedby')).toBe(false);
	});

	test('un aria-describedby escrito a mano sigue valiendo, una sola vez', async () => {
		const { vista } = armar({ extra: { 'aria-describedby': 'ayuda-externa' } });
		await abrir(vista);

		expect(elPanel()?.getAttribute('aria-describedby')).toBe('ayuda-externa');
	});

	test('la descripción usa un token que existe', async () => {
		// La copia de la que salió esto traía `text-[hsl(var(--muted-foreground))]`,
		// un resto de shadcn: esa variable no existe en ningún tema de VasakOS,
		// así que el color no se aplicaba.
		const { vista } = armar();
		await abrir(vista);

		const descripcion = elPanel()?.querySelector('p');

		expect(descripcion?.className).toContain('text-tx-muted');
		expect(descripcion?.className).not.toContain('muted-foreground');
	});
});

describe('los atributos de quien lo usa', () => {
	test('la clase llega al panel', async () => {
		// Mismo detalle que en el tooltip: la raíz es un `Teleport`, así que
		// `class` no puede caer sola.
		const { vista } = armar({ clase: 'max-w-3xl' });
		await abrir(vista);

		expect(elPanel()?.className).toContain('max-w-3xl');
	});

	test('y los demás también, que es lo que deja ponerle un `id`', async () => {
		// Apagar el `fallthrough` para repartir la `class` a mano se lleva
		// puesto todo lo demás.
		const { vista } = armar({ titulo: false, extra: { id: 'el-dialogo' } });
		await abrir(vista);

		expect(elPanel()?.id).toBe('el-dialogo');
	});

	test('sin título visible, el nombre lo pone `ariaLabel`', async () => {
		// Es una propiedad declarada y no un atributo que cae. Por ahí no se
		// podía aunque el atributo llegara: con `strictTemplates`, un
		// `aria-label` escrito sobre el componente es un error de tipos, porque
		// de un `Teleport` no se deduce ningún elemento al que pertenezca. Lo
		// que quedaba era un `v-bind` de objeto, que no se comprueba.
		const { vista } = armar({ titulo: false, extra: { ariaLabel: 'Viendo foto-2.png' } });
		await abrir(vista);

		expect(elPanel()?.getAttribute('aria-label')).toBe('Viendo foto-2.png');
	});

	test('y con título visible gana el título, sin dos nombres a la vez', async () => {
		// Los dos puestos dejan al lector de pantalla eligiendo: `aria-label`
		// le gana a `aria-labelledby` en algunos, al revés en otros. El que se
		// ve en la pantalla es el título, así que ése manda.
		const { vista } = armar({ extra: { ariaLabel: 'Otro nombre' } });
		await abrir(vista);

		expect(elPanel()?.hasAttribute('aria-label')).toBe(false);
		expect(elPanel()?.getAttribute('aria-labelledby')).toBeTruthy();
	});
});

describe('cuando el diálogo se va sin cerrarse', () => {
	test('el foco vuelve igual', async () => {
		// Desmontar con `open` todavía en `true` se lleva el panel puesto. Sin
		// devolver el foco desde el desmontaje, queda en un elemento que ya no
		// está en el documento: el teclado empieza otra vez desde arriba.
		const abridor = document.createElement('button');
		abridor.className = 'abridor-de-afuera';
		document.body.appendChild(abridor);
		abridor.focus();

		const { vista } = armar({ desdeAbierto: true });
		await nextTick();
		await nextTick();
		expect(document.activeElement).toBe(elPanel());

		vistas.delete(vista);
		vista.unmount();
		await nextTick();

		expect(document.activeElement).toBe(abridor);
	});
});

/** El velo teñido, que es la capa gris de atrás del panel. */
// `bg-ui-border/40` y no `bg-ui-border-dark/40`: ese token no existe en el
// `@theme` de ninguna aplicación, así que el velo no se teñía de nada. El
// vivo ya vale el color oscuro cuando el tema está en oscuro.
const elVeloTenido = () => document.body.querySelector('.bg-ui-scrim');

describe('la forma de pantalla completa', () => {
	test('no trae las clases que quien lo usa tendría que deshacer', async () => {
		// Es lo único que hace que la clase de quien lo usa mande. Las dos van en
		// el mismo atributo, y ahí no gana la última escrita sino la que Tailwind
		// haya emitido después en la hoja: un `max-w-none` puesto desde afuera
		// puede perder contra el `max-w-lg` de acá. La forma estable de que mande
		// es que la clase que compite no esté.
		const { vista } = armar({ extra: { size: 'full' }, clase: 'bg-ui-bg/80' });
		await abrir(vista);

		const clases = elPanel()?.className ?? '';
		expect(clases).not.toContain('max-w-lg');
		expect(clases).not.toContain('border-ui-border');
		expect(clases).not.toContain('p-6');
		expect(clases).toContain('h-full');
		// Y la de quien lo usa sigue llegando: es lo que dibuja el fondo ahora.
		expect(clases).toContain('bg-ui-bg/80');
	});

	test('y el velo no se tiñe, que si no son dos capas de gris', async () => {
		// El panel tapa la ventana entera, así que la tinta del velo sólo se
		// suma a la del panel. Con la de la galería —`bg-ui-bg/80`— quedaba más
		// oscuro que la foto que se está mirando.
		const { vista } = armar({ extra: { size: 'full' } });
		await abrir(vista);

		expect(elVeloTenido()).toBeNull();
	});

	test('el diálogo de siempre sí lo tiñe, y trae su caja', async () => {
		const { vista } = armar();
		await abrir(vista);

		expect(elVeloTenido()).not.toBeNull();
		expect(elPanel()?.className ?? '').toContain('max-w-lg');
	});

	test('sigue siendo un diálogo: encierra el foco y Escape lo cierra', async () => {
		// Es lo único por lo que el visor de fotos lo usa. Si `full` se llevara
		// puesto el comportamiento, adoptarlo no tendría sentido.
		const { vista, abierto } = armar({ extra: { size: 'full' } });
		await abrir(vista);

		expect(document.activeElement).toBe(elPanel());

		const ultimo = document.body.querySelector<HTMLElement>('.borrar');
		ultimo?.focus();
		teclearDentro('Tab');
		await nextTick();
		expect(document.activeElement).toBe(document.body.querySelector('.cancelar'));

		teclearDentro('Escape');
		await nextTick();
		expect(abierto.value).toBe(false);
	});
});

describe('el redondeo de la ventana', () => {
	test('la tinta del velo no asoma en cuadrado por fuera del marco', async () => {
		// El velo es `fixed inset-0` —la pantalla entera— y la ventana es
		// transparente con las esquinas redondeadas: un rectángulo recto deja
		// tres o cuatro píxeles de gris en cada esquina, fuera del marco y
		// sobre el escritorio. Es el mismo radio que usa `WindowFrame`.
		const { vista } = armar();
		await abrir(vista);

		expect(elVeloTenido()?.className).toContain('rounded-corner-window');
	});

	test('y el panel a pantalla completa tampoco, ni lo que dibuje adentro', async () => {
		// Ahí el fondo lo pone quien lo usa, sobre un panel que tapa la
		// pantalla entera: sin el redondeo asoma igual, y encima es opaco.
		//
		// Y hace falta recortar además: el radio recorta lo que pinta **este**
		// elemento y no lo que pinten sus descendientes, así que un hijo con
		// fondo propio volvería a dejar las esquinas cuadradas. Lo marcó la
		// revisión.
		const { vista } = armar({ extra: { size: 'full' } });
		await abrir(vista);

		expect(elPanel()?.className).toContain('rounded-corner-window');
		expect(elPanel()?.className).toContain('overflow-hidden');
	});
});

describe('el ancho', () => {
	test('el de siempre y el ancho son dos formas, no una clase que se pisa', async () => {
		// Pisar el ancho del sistema desde afuera funciona para ensanchar y no
		// para angostar: las dos clases van en el mismo atributo y ahí gana la
		// que Tailwind haya emitido después en la hoja, que sigue el orden de
		// la escala. `max-w-2xl` le gana a `max-w-lg`; `max-w-xs` no. Sin error
		// y sin forma de enterarse salvo mirándolo.
		const normal = armar();
		await abrir(normal.vista);
		expect(elPanel()?.className).toContain('max-w-lg');

		normal.vista.unmount();
		vistas.delete(normal.vista);
		for (const suelto of document.body.querySelectorAll('[role="dialog"]')) {
			suelto.parentElement?.remove();
		}

		const ancho = armar({ extra: { size: 'lg' } });
		await abrir(ancho.vista);
		expect(elPanel()?.className).toContain('max-w-2xl');
		expect(elPanel()?.className).not.toContain('max-w-lg');
	});

	test('y el ancho sigue trayendo la caja: borde, fondo y relleno', async () => {
		const { vista } = armar({ extra: { size: 'lg' } });
		await abrir(vista);

		const clases = elPanel()?.className ?? '';
		expect(clases).toContain('border-ui-line');
		expect(clases).toContain('p-6');
	});

	test('la caja es la de Once UI: flotante, opaca, radio xl y sombra xl', async () => {
		// vue-libvasak#74: era `bg-ui-bg/80` —se veía lo de atrás sin
		// desenfocar— con `shadow-lg` de Tailwind.
		const { vista } = armar();
		await abrir(vista);

		const clases = elPanel()?.className ?? '';
		for (const clase of ['bg-ui-float', 'rounded-corner-xl', 'shadow-surface-xl', 'overflow-y-auto']) {
			expect(clases).toContain(clase);
		}
		expect(clases).not.toMatch(/bg-ui-bg|shadow-lg|backdrop-blur/);
	});
});
