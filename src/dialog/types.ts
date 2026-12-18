/**
 * El contrato entre las piezas de un diálogo modal.
 *
 * Como el menú y el tooltip, un diálogo es un componente repartido: la raíz
 * sabe si está abierto, el contenido se teletransporta al `body` para que no lo
 * recorte nada, y el título vive dentro del contenido pero tiene que poder
 * nombrarlo desde afuera. Eso último es lo que no se puede pasar por
 * propiedades: el `aria-labelledby` del diálogo apunta al `id` de un título que
 * escribió quien lo usa, y que puede no existir.
 *
 * Hasta la 1.x los nombres estaban en castellano (`ContextoDelDialogo`,
 * `usarElDialogo`…). Siguen exportados como alias obsoletos desde `index.ts`.
 */

import { computed, inject, type InjectionKey, ref, type Ref } from 'vue';

export interface DialogContext {
	open: Ref<boolean>;
	close: () => void;
	/** El `id` del título, si hay uno, para el `aria-labelledby` del diálogo. */
	titleId: Ref<string | null>;
	setTitle: (id: string | null) => void;
	/** El `id` de la descripción, si hay una, para el `aria-describedby`. */
	descriptionId: Ref<string | null>;
	setDescription: (id: string | null) => void;
}

export const DIALOG_KEY: InjectionKey<DialogContext> = Symbol('diálogo de vasak');

/**
 * El diálogo que envuelve a este componente.
 *
 * Fuera de un `Dialog` devuelve un contexto suelto en vez de reventar: un
 * título o un pie montados solos —en una prueba, en una vista previa— tienen
 * que dibujarse igual.
 */
export function useDialog(): DialogContext {
	const context = inject(DIALOG_KEY, null);
	if (context) return context;

	const open = ref(false);
	return {
		open: computed(() => open.value) as Ref<boolean>,
		close: () => {
			open.value = false;
		},
		titleId: ref(null),
		setTitle: () => {},
		descriptionId: ref(null),
		setDescription: () => {},
	};
}

/**
 * El estado que comparte la raíz con sus piezas: qué título y qué descripción
 * están montados.
 *
 * Vive acá y no suelto en `Dialog.vue` para poder probar el registro y la baja
 * sin montar ningún componente —los `.vue` quedan fuera de la cobertura—, y
 * para que el título y la descripción se registren igual, que es justo lo que
 * pedía el diálogo: que la descripción se auto-registre «como ya hace el
 * título».
 */
export function createDialogRegistry(): Pick<
	DialogContext,
	'titleId' | 'setTitle' | 'descriptionId' | 'setDescription'
> {
	const titleId = ref<string | null>(null);
	const descriptionId = ref<string | null>(null);
	return {
		titleId,
		setTitle: (id: string | null) => {
			titleId.value = id;
		},
		descriptionId,
		setDescription: (id: string | null) => {
			descriptionId.value = id;
		},
	};
}

/**
 * El `id` que el diálogo pone en su `aria-describedby`, resuelto a partir de lo
 * que hay: la descripción montada o la referencia que puso a mano quien lo usa.
 *
 * Gana la que escribió quien lo usa: si cableó un `aria-describedby` explícito,
 * ésa es la que quiere, y la del `DialogDescription` no se suma —dos ids
 * repetidos o uno colgando es peor que uno solo—. Sin ninguna de las dos no se
 * emite el atributo: un `aria-describedby` que apunta a un nodo inexistente
 * deja al lector de pantalla callado y nadie se entera.
 */
export function resolveDescribedBy(
	descriptionId: string | null,
	manual: string | null | undefined
): string | undefined {
	if (manual) return manual;
	return descriptionId ?? undefined;
}

/**
 * Un `id` por título montado: dos diálogos con el mismo rompen el
 * `aria-labelledby` de los dos. Con un contador y no con azar.
 */
let counter = 0;
export function nextTitleId(): string {
	counter += 1;
	return `vsk-dialog-title-${counter}`;
}

/**
 * Lo mismo para la descripción: un `id` único por `DialogDescription` montado,
 * para que el `aria-describedby` de un diálogo no termine apuntando al de otro.
 */
let descriptionCounter = 0;
export function nextDescriptionId(): string {
	descriptionCounter += 1;
	return `vsk-dialog-description-${descriptionCounter}`;
}
