// Documento de identidad del cliente: limpieza y validación de DNI, RUC y Carné de Extranjería.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirCRM, terminar } from './ayudantes.mjs';

let app;
before(async () => { app = await abrirCRM(null); });
after(async () => { await app.cerrar(); await terminar(); });

test('el documento se guarda sin espacios, puntos ni guiones y en mayúsculas', async () => {
  assert.equal(await app.crm(`normDocumento(' 20.481-234 567 ')`), '20481234567');
  assert.equal(await app.crm(`normDocumento('ab-123456')`), 'AB123456');
  assert.equal(await app.crm(`normDocumento(null)`), '');
});

test('DNI: 8 dígitos', async () => {
  assert.equal(await app.crm(`validarDocumento('DNI','45678912')`), '');
  assert.match(await app.crm(`validarDocumento('DNI','4567891')`), /8 dígitos/);
});

test('RUC: 11 dígitos que empiezan con 10, 15, 16, 17 o 20', async () => {
  assert.equal(await app.crm(`validarDocumento('RUC','20481234567')`), '');
  assert.equal(await app.crm(`validarDocumento('RUC','10456789123')`), '');
  assert.match(await app.crm(`validarDocumento('RUC','30481234567')`), /RUC/);
  assert.match(await app.crm(`validarDocumento('RUC','2048123456')`), /RUC/);
});

test('Carné de Extranjería: 8 a 12 letras o números', async () => {
  assert.equal(await app.crm(`validarDocumento('CE','001234567')`), '');
  assert.match(await app.crm(`validarDocumento('CE','1234')`), /Extranjería/);
});

test('el documento es obligatorio', async () => {
  assert.match(await app.crm(`validarDocumento('DNI','')`), /obligatorio/);
});
