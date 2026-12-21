/**
 * Ola y HotelDO venden solo a agencias. Estos conectores están DESACTIVADOS.
 * Para activarlos hacen falta credenciales de agencia y la documentación de la API que
 * entrega cada mayorista: implementar `buscar()` (devuelve ofertas con el formato de
 * normalizar() en ofertas.mjs), cargar los secrets y poner *_ENABLED=true.
 * No inician sesión en la web ni intentan evitar el login.
 */
function conector(nombre, prefijo) {
  return {
    nombre,
    activo: () => process.env[`${prefijo}_ENABLED`] === 'true',
    async buscar() {
      throw new Error(`${nombre}: falta implementar la API con la documentación de agencia`);
    },
  };
}
export const MAYORISTAS = [conector('Ola', 'OLA'), conector('HotelDO', 'HOTELDO')];
