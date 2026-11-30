// tests/emailService.test.js
// Verifica el contenido del correo de reprogramación sin enviarlo: en
// NODE_ENV=test el envío real está deshabilitado.
import { construirCorreoEntregaReprogramada } from '../src/services/emailService.js';

describe('Correo de entrega reprogramada', () => {
  const pedido = {
    id: 123,
    total: 85000,
    fechaEntrega: '2026-12-02',
    cliente: {
      nombres: 'Laura',
      apellidos: 'Gómez',
      nombreCompleto: 'Laura Gómez',
      correo: 'laura@example.com',
    },
  };

  it('incluye el pedido, el cliente y ambas fechas', () => {
    const correo = construirCorreoEntregaReprogramada({
      pedido,
      fechaAnterior: '2026-11-30',
    });

    expect(correo.subject).toContain('123');
    expect(correo.html).toContain('Laura Gómez');
    expect(correo.html).toContain('30/11/2026');
    expect(correo.html).toContain('02/12/2026');
    expect(correo.text).toContain('30/11/2026');
    expect(correo.text).toContain('02/12/2026');
  });

  it('devuelve null si no hay pedido', () => {
    expect(
      construirCorreoEntregaReprogramada({ pedido: null, fechaAnterior: '2026-11-30' })
    ).toBeNull();
  });
});
