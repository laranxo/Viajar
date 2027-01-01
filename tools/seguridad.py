# Seguridad por país: fichas del MAEC (Ministerio de Asuntos Exteriores), con fecha, enlace y peor nivel de riesgo.
# La usa tools/build_db.py. Antes solo estaba en data/db.json y se perdía al regenerar.
SAFETY = {
 "MA": {
  "source_name": "MAEC – Recomendaciones de viaje",
  "url": "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Marruecos",
  "source_type": "A",
  "updated": "2026-12-03",
  "consulted": "2026-12-11",
  "worst": "medio",
  "avoid": {
   "places": ["GUE"],
   "text": "paso por tierra de Marruecos a Mauritania (Guerguerat – PK55): no se recomienda."
  },
  "summary": "Sin zonas de riesgo alto. No se recomienda pasar por tierra de Marruecos a Mauritania. Evitar zonas militares y desierto sin señalizar cerca de Argelia; prudencia en zonas rurales aisladas y en el Rif (Ketama). Desaconseja Al Haouz y Taroudant (seísmo de 2023).",
  "status": "confirmado"
 },
 "MR": {
  "source_name": "MAEC – Recomendaciones de viaje",
  "url": "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Mauritania",
  "source_type": "A",
  "updated": "2025-11-19",
  "consulted": "2026-12-11",
  "worst": "alto",
  "summary": "Litoral Nuadibú–Nuakchot–Rosso: riesgo bajo. Hasta el meridiano 12° O: medio (Chinguetti y Uadane con precaución). Al este de 12° O y fronteras con Sáhara Occidental, Argelia y Malí: alto. Zona prohibida Cheggat–Ain Bentili–Dhar Tichitt–Lemreyye. Puede haber minas junto a la pista del PK55 y en algunos puestos fronterizos piden una autorización previa. No conducir de noche.",
  "status": "confirmado"
 },
 "DZ": {
  "source_name": "MAEC – Recomendaciones de viaje",
  "url": "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Argelia",
  "source_type": "A",
  "updated": "2026-12-02",
  "consulted": "2026-12-11",
  "worst": "alto",
  "summary": "Alto: campamentos de Tinduf. Medio: fronteras con Malí, Níger, Túnez y Libia; desierto en grupo y con guía. Resto sin problemas con precauciones básicas.",
  "status": "confirmado"
 },
 "TN": {
  "source_name": "MAEC – Recomendaciones de viaje",
  "url": "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=T%c3%banez",
  "source_type": "A",
  "updated": "2026-04-22",
  "consulted": "2026-12-11",
  "worst": "alto",
  "summary": "Se desaconseja viajar por las zonas fronterizas. Alto: frontera con Argelia (monte Chaâmbi, Kasserine, El Kef) y con Libia (Ben Guerdane, desierto al sur de El Borma–Ben Guerdane). Medio: sur de Tataouine a Zarzis y este de Jendouba y El Kef. Ninguna zona libre de riesgo.",
  "status": "confirmado"
 },
 "LY": {
  "source_name": "MAEC – Recomendaciones de viaje",
  "url": "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Libia",
  "source_type": "A",
  "updated": "2026-11-16",
  "consulted": "2026-12-11",
  "worst": "extremo",
  "summary": "Riesgo extremo: todo el país es zona a evitar; se desaconseja viajar salvo necesidad. No se emiten visados de turismo. Sobre todo Bengasi, Beni Walid, Sirte, Zawiya, Ubari y fronteras del sur. Nada de desplazamientos de noche.",
  "status": "confirmado"
 },
 "EG": {
  "source_name": "MAEC – Recomendaciones de viaje",
  "url": "https://www.exteriores.gob.es/es/ServiciosAlCiudadano/Paginas/Detalle-recomendaciones-de-viaje.aspx?trc=Egipto",
  "source_type": "A",
  "updated": "2026-10-19",
  "consulted": "2026-12-11",
  "worst": "alto",
  "summary": "Alto: norte del Sinaí y Rafah (cerrado; Sinaí norte con permiso). Medio: fronteras con Libia y Sudán y desierto Occidental por libre. Bajo: El Cairo, Alejandría, Luxor, Asuán, costa del mar Rojo.",
  "status": "confirmado"
 }
}
