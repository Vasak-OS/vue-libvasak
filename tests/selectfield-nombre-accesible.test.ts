/**
 * El nombre accesible de `SelectField` incluye el valor elegido: el `aria-label`
 * del botón tapa su contenido, así que se compone «etiqueta: valor».
 */

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mount, type VueWrapper } from '@vue/test-utils';
import SelectField from '../src/forms/SelectField.vue';
import { olvidarTodo } from './dobles';

const vistas: VueWrapper[] = [];
const OPCIONES = [
	{ value: 'es', label: 'Español' },
	{ value: 'en', label: 'English' },
];

function montar(props: Record<string, unknown>, attrs: Record<string, unknown> = {}) {
	const vista = mount(SelectField, { props: { options: OPCIONES, ...props }, attrs, attachTo: document.body });
	vistas.push(vista);
	return vista;
}

beforeEach(() => olvidarTodo());
afterEach(() => {
	for (const vista of vistas.splice(0)) vista.unmount();
	document.body.innerHTML = '';
});

describe('nombre accesible de SelectField', () => {
	test('con etiqueta y valor elegido el botón dice «Etiqueta: Valor»', () => {
		const vista = montar({ modelValue: 'en', label: 'Idioma' });
		expect(vista.get('button').attributes('aria-label')).toBe('Idioma: English');
	});

	test('con etiqueta y sin opción que coincida dice sólo la etiqueta', () => {
		const vista = montar({ modelValue: 'fr', label: 'Idioma' });
		expect(vista.get('button').attributes('aria-label')).toBe('Idioma');
	});

	test('sin etiqueta el botón no lleva aria-label y se nombra por su contenido', () => {
		const vista = montar({ modelValue: 'es' });
		expect(vista.get('button').attributes('aria-label')).toBeUndefined();
	});

	test('el aria-label de quien lo usa gana y no se compone', () => {
		const vista = montar({ modelValue: 'en', label: 'Idioma' }, { 'aria-label': 'Lengua de la interfaz' });
		expect(vista.get('button').attributes('aria-label')).toBe('Lengua de la interfaz');
	});
});
