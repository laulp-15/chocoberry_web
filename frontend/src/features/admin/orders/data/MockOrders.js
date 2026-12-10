// src/features/admin/orders/data/mockOrders.js

export const INITIAL_ORDERS = [
  {
    id: 101, cliente: "Laura Gómez", clienteIdentificacion: "1017123456", direccion: "Calle 48 # 72-18", fecha: "2026-09-01",
    municipio: "bello", instrucciones: "Tocar el timbre dos veces.",
    recipientName: "Laura Gómez", recipientPhone: "310 456 7890",
    comprobante: null, estado: "entregado",
    products: [{ lineId: "l1", productId: "caja-romance", productName: "Caja Romance", quantity: 12, color: "Rosa Pastel", colorHex: "#E6839F", letrasFresas: "TE AMO", mensajeTarjeta: "¡Feliz cumpleaños!", units: 1, unitPrice: 55000 }],
    subtotal: 55000, shippingCost: 12000, total: 67000,
   evidence: {
  deliveredAt: "2026-09-01 14:30",
  comments: "Se entregó en la puerta y se recibió conforme.",
  photoUrl: "/img/Productos/Diaespe_1.jpg" // <-- Así de sencillo
}
  },
  {
    id: 102, cliente: "Mariana Rodríguez", clienteIdentificacion: "1032456789", direccion: "Carrera 43 # 33-27", fecha: "2026-09-02",
    municipio: "envigado", instrucciones: "",
    recipientName: "Mariana Rodríguez", recipientPhone: "315 987 6543",
    comprobante: null, estado: "en_preparacion",
    products: [{ lineId: "l2", productId: "torre-cumpleanos", productName: "Torre Cumpleaños", quantity: 30, color: "Blanco", colorHex: "#F3EFE0", letrasFresas: "", mensajeTarjeta: "", units: 1, unitPrice: 130000 }],
    subtotal: 130000, shippingCost: 10000, total: 140000,
  },
  {
    id: 103, cliente: "Ana Martínez", clienteIdentificacion: "1098765432", direccion: "Calle 52 # 45-31", fecha: "2026-09-02",
    municipio: "sabaneta", instrucciones: "Dejar con el celador.",
    recipientName: "Ana Martínez", recipientPhone: "300 123 4567",
    comprobante: null, estado: "despachado",
    products: [{ lineId: "l3", productId: "mini-antojo", productName: "Mini Antojo", quantity: 6, color: "Marrón", colorHex: "#93644B", letrasFresas: "", mensajeTarjeta: "Gracias por todo", units: 2, unitPrice: 35000 }],
    subtotal: 70000, shippingCost: 12000, total: 82000,
  },
  {
    id: 104, cliente: "Carlos Pérez", clienteIdentificacion: "71234567", direccion: "Carrera 27 # 36 Sur-14", fecha: "2026-09-03",
    municipio: "itagui", instrucciones: "",
    recipientName: "Carlos Pérez", recipientPhone: "320 654 9871",
    comprobante: null, estado: "cancelado",
    products: [{ lineId: "l4", productId: "caja-fiesta", productName: "Caja Fiesta", quantity: 16, color: "Blanco", colorHex: "#F3EFE0", letrasFresas: "", mensajeTarjeta: "", units: 1, unitPrice: 75000 }],
    subtotal: 75000, shippingCost: 10000, total: 85000,
  },
  {
    id: 105, cliente: "Valentina López", clienteIdentificacion: "1020456789", direccion: "Calle 35 # 50-62", fecha: "2026-09-04",
    municipio: "medellin", instrucciones: "",
    recipientName: "Valentina López", recipientPhone: "301 765 4321",
    comprobante: null, estado: "pendiente",
    products: [{ lineId: "l5", productId: "fresas-elegancia", productName: "Fresas Elegancia", quantity: 12, color: "Rosa Pastel", colorHex: "#E6839F", letrasFresas: "MAMÁ", mensajeTarjeta: "Con amor", units: 1, unitPrice: 55000 }],
    subtotal: 55000, shippingCost: 10000, total: 65000,
  },
  {
    id: 106, cliente: "Sebastián Torres", clienteIdentificacion: "1015987654", direccion: "Carrera 43A # 65 Sur-08", fecha: "2026-09-05",
    municipio: "copacabana", instrucciones: "",
    recipientName: "Sebastián Torres", recipientPhone: "318 222 3344",
    comprobante: null, estado: "en_preparacion",
    products: [{ lineId: "l6", productId: "detalle-sorpresa", productName: "Detalle Sorpresa", quantity: 8, color: "Verde Menta", colorHex: "#59C093", letrasFresas: "", mensajeTarjeta: "", units: 3, unitPrice: 45000 }],
    subtotal: 135000, shippingCost: 15000, total: 150000,
  },
  {
    id: 107, cliente: "Daniela Ramírez", clienteIdentificacion: "1045671234", direccion: "Calle 10 # 34-56", fecha: "2026-09-05",
    municipio: "barbosa", instrucciones: "Llamar antes de subir.",
    recipientName: "Daniela Ramírez", recipientPhone: "312 345 6789",
    comprobante: null, estado: "despachado",
    products: [{ lineId: "l7", productId: "caja-aniversario", productName: "Caja Aniversario", quantity: 16, color: "Lila", colorHex: "#C38FDD", letrasFresas: "10 AÑOS", mensajeTarjeta: "Feliz aniversario", units: 1, unitPrice: 75000 }],
    subtotal: 75000, shippingCost: 20000, total: 95000,
  },
  {
    id: 108, cliente: "Andrés Herrera", clienteIdentificacion: "1056784321", direccion: "Calle 50 # 49-22", fecha: "2026-09-06",
    municipio: "la-estrella", instrucciones: "",
    recipientName: "Andrés Herrera", recipientPhone: "314 555 6677",
    comprobante: null, estado: "pendiente",
    products: [{ lineId: "l8", productId: "combo-antojo-doble", productName: "Combo Antojo Doble", quantity: 8, color: "Azul Celeste", colorHex: "#64BFE8", letrasFresas: "", mensajeTarjeta: "", units: 2, unitPrice: 45000 }],
    subtotal: 90000, shippingCost: 13000, total: 103000,
  },
];
