export function bookingsCsv(bookings, rooms) {
  const roomNames = Object.fromEntries(rooms.map((room) => [room.id, room.name]));
  const rows = [["ID", "Status", "Guest", "Email", "Phone", "Room", "Check-in", "Check-out", "Guests", "Submitted"]];
  for (const booking of bookings) {
    rows.push([booking.id, booking.status, booking.fullName, booking.email, booking.phone, roomNames[booking.roomType] || booking.roomType, booking.checkIn, booking.checkOut, booking.guests, booking.createdAt]);
  }
  return rows.map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function bookingsPdf(bookings, rooms) {
  const roomNames = Object.fromEntries(rooms.map((room) => [room.id, room.name]));
  const lines = ["Tersur Bookings", `Generated: ${new Date().toISOString()}`, ""];
  for (const booking of bookings.slice(0, 60)) {
    lines.push(`${booking.createdAt} | ${booking.status} | ${booking.fullName} | ${roomNames[booking.roomType] || booking.roomType} | ${booking.checkIn} to ${booking.checkOut}`);
  }
  const content = lines.map(escapePdf).map((line, index) => `BT /F1 10 Tf 40 ${780 - index * 14} Td (${line}) Tj ET`).join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${Buffer.byteLength(content)} >> stream\n${content}\nendstream endobj`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${object}\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

function escapePdf(value) {
  return String(value).replace(/[\\()]/g, "\\$&");
}
