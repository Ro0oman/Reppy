// Precio de los giros extra de la ruleta (ticket de la tienda o «comprar y girar»): se dobla
// con cada compra del día y al día siguiente vuelve al precio base.
import { query } from '../db.js';

export const TICKET_NAME = 'Ticket de Ruleta';
const BASE_PRICE = 5;

/** Tickets que lleva comprados hoy, como expresión SQL sobre `users`. */
export const TICKETS_TODAY = `CASE WHEN last_roulette_ticket_bought_at::date = CURRENT_DATE
  THEN COALESCE(roulette_tickets_bought_today, 0) ELSE 0 END`;

export const ticketPrice = (boughtToday, basePrice) => (basePrice || BASE_PRICE) * 2 ** boughtToday;

/** Precio del próximo ticket, para enseñarlo. Al cobrar se calcula con la fila bloqueada. */
export async function getTicketPrice(userId, basePrice) {
  const { rows } = await query(`SELECT ${TICKETS_TODAY} AS bought FROM users WHERE id = $1`, [userId]);
  return ticketPrice(rows[0]?.bought ?? 0, basePrice);
}

/** Apunta una compra. Llamar en la misma transacción que cobra las gemas. */
export const countTicketPurchase = (client, userId) => client.query(
  `UPDATE users
   SET roulette_tickets_bought_today = ${TICKETS_TODAY} + 1, last_roulette_ticket_bought_at = CURRENT_TIMESTAMP
   WHERE id = $1`,
  [userId]
);
