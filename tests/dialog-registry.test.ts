/**
 * El registro del diálogo y la resolución de su `aria-describedby`.
 *
 * Es la lógica que no vive en un `.vue` (los `.vue` no cuentan para la
 * cobertura): quién está montado como título o descripción, y qué id termina
 * en el atributo.
 */

import { describe, expect, test } from 'bun:test';
import { createDialogRegistry, nextDescriptionId, resolveDescribedBy } from '../src/dialog/types';

describe('resolveDescribedBy', () => {
	test('gana la referencia escrita a mano sobre la registrada', () => {
		expect(resolveDescribedBy('vsk-dialog-description-1', 'ayuda-externa')).toBe('ayuda-externa');
	});

	test('sin referencia a mano se usa la de la descripción registrada', () => {
		expect(resolveDescribedBy('vsk-dialog-description-1', undefined)).toBe('vsk-dialog-description-1');
		expect(resolveDescribedBy('vsk-dialog-description-1', null)).toBe('vsk-dialog-description-1');
	});

	test('una referencia a mano vacía cae a la registrada', () => {
		expect(resolveDescribedBy('vsk-dialog-description-1', '')).toBe('vsk-dialog-description-1');
	});

	test('sin ninguna de las dos no hay atributo', () => {
		expect(resolveDescribedBy(null, undefined)).toBeUndefined();
		expect(resolveDescribedBy(null, null)).toBeUndefined();
		expect(resolveDescribedBy(null, '')).toBeUndefined();
	});

	test('solo la referencia a mano alcanza si no hay descripción', () => {
		expect(resolveDescribedBy(null, 'ayuda-externa')).toBe('ayuda-externa');
	});
});

describe('nextDescriptionId', () => {
	test('cada llamada da un id distinto con el prefijo de la descripción', () => {
		const a = nextDescriptionId();
		const b = nextDescriptionId();
		expect(a).not.toBe(b);
		expect(a.startsWith('vsk-dialog-description-')).toBe(true);
		expect(b.startsWith('vsk-dialog-description-')).toBe(true);
	});
});

describe('createDialogRegistry', () => {
	test('arranca sin título ni descripción', () => {
		const registry = createDialogRegistry();
		expect(registry.titleId.value).toBeNull();
		expect(registry.descriptionId.value).toBeNull();
	});

	test('registrar y dar de baja la descripción', () => {
		const registry = createDialogRegistry();
		registry.setDescription('d-1');
		expect(registry.descriptionId.value).toBe('d-1');
		registry.setDescription(null);
		expect(registry.descriptionId.value).toBeNull();
	});

	test('registrar y dar de baja el título', () => {
		const registry = createDialogRegistry();
		registry.setTitle('t-1');
		expect(registry.titleId.value).toBe('t-1');
		registry.setTitle(null);
		expect(registry.titleId.value).toBeNull();
	});

	test('el título y la descripción son independientes', () => {
		const registry = createDialogRegistry();
		registry.setTitle('t-1');
		registry.setDescription('d-1');
		registry.setDescription(null);
		expect(registry.titleId.value).toBe('t-1');
		registry.setTitle(null);
		registry.setDescription('d-2');
		expect(registry.descriptionId.value).toBe('d-2');
	});

	test('dos registros no comparten estado', () => {
		const a = createDialogRegistry();
		const b = createDialogRegistry();
		a.setDescription('d-1');
		expect(b.descriptionId.value).toBeNull();
	});
});
