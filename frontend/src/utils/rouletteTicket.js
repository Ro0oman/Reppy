// El ticket de ruleta es un consumible de la tienda, pero no se «activa»: se gasta al girar.
// El nombre es el mismo que TICKET_NAME en backend/utils/rouletteTicket.js.
export const isRouletteTicket = (item) => item?.name === 'Ticket de Ruleta';
