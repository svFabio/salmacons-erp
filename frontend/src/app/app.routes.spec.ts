import { routes } from './app.routes';

describe('app routes', () => {
  it('incluye ruta publica portal/:token y todas las rutas protegidas de Salmatecons', () => {
    const portalRoute = routes.find((r) => r.path === 'portal/:token');
    expect(portalRoute).toBeDefined();

    const appRoute = routes.find((r) => r.path === 'app');
    expect(appRoute).toBeDefined();

    const children = appRoute?.children?.map((r) => r.path) ?? [];
    expect(children).toContain('proyectos');
    expect(children).toContain('presupuestos');
    expect(children).toContain('cronograma');
    expect(children).toContain('almacen');
    expect(children).toContain('mano-de-obra');
    expect(children).toContain('avance-cierre');
    expect(children).toContain('gerencia');
    expect(children).toContain('usuarios');
    expect(children).toContain('sincronizacion');
  });
});
