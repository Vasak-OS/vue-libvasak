/**
 * `fieldLabel` compone «etiqueta: valor» en el `aria-label` de `SelectField`
 * sin dibujar ninguna etiqueta: sirve cuando la visible la dibuja otro
 * (un `FormGroup` con su `<label for>` externo).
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

describe('fieldLabel de SelectField', () => {
	test('con fieldLabel y valor elegido el botón dice «Etiqueta: Valor»', () => {
		const vista = montar({ modelValue: 'en', fieldLabel: 'Idioma' });
		expect(vista.get('button').attributes('aria-label')).toBe('Idioma: English');
	});

	test('con fieldLabel y sin opción que coincida dice sólo la etiqueta', () => {
		const vista = montar({ modelValue: 'fr', fieldLabel: 'Idioma' });
		expect(vista.get('button').attributes('aria-label')).toBe('Idioma');
	});

	test('con fieldLabel no dibuja ninguna etiqueta', () => {
		const vista = montar({ modelValue: 'en', fieldLabel: 'Idioma' });
		expect(vista.findAll('label')).toHaveLength(0);
	});

	test('si están label y fieldLabel gana label: la dibuja y compone con ella', () => {
		const vista = montar({ modelValue: 'en', label: 'Idioma', fieldLabel: 'Otra' });
		expect(vista.findAll('label')).toHaveLength(1);
		expect(vista.get('label').text()).toContain('Idioma');
		expect(vista.get('button').attributes('aria-label')).toBe('Idioma: English');
	});

	test('el aria-label de quien lo usa gana sobre fieldLabel', () => {
		const vista = montar({ modelValue: 'en', fieldLabel: 'Idioma' }, { 'aria-label': 'Lengua de la interfaz' });
		expect(vista.get('button').attributes('aria-label')).toBe('Lengua de la interfaz');
	});
});
