-- CENTINELA: datos de demostración (ficticios)
-- Se asignan al usuario analista; cambiar el email si es otro.

alter table public.reportes disable trigger antes_de_insertar;

insert into public.reportes
  (user_id, organismo, tipo, sistema_afectado, descripcion, datos_personales, servicio_caido, indicador, prioridad, estado, created_at)
select u.id, v.organismo, v.tipo, v.sistema, '[DEMO] ' || v.descr, v.dp, v.sc, v.ind, v.prio, v.estado, now() - v.hace
from (select id from auth.users where email = 'ailu.arancibia8+analista@gmail.com') u,
(values
 ('Escuela Técnica N° 12','phishing','Correo institucional','Mail falso de la AFIP pidiendo credenciales',false,false,'pagos-falsos.com','media','nuevo',interval '5 hours'),
 ('Clínica del Parque','phishing','Casillas de correo','Mensaje con link a un cobro inexistente',true,false,'pagos-falsos.com','alta','en_analisis',interval '3 hours'),
 ('Cooperativa Eléctrica','ransomware','Servidor de facturación','Archivos cifrados y pedido de rescate',false,true,null,'critica','nuevo',interval '2 hours'),
 ('Municipalidad de Funes','acceso_no_autorizado','Portal de empleados','Intentos de ingreso con credenciales robadas',true,false,'203.0.113.45','alta','en_analisis',interval '1 day'),
 ('Hospital Regional','acceso_no_autorizado','Sistema de turnos','Accesos repetidos fuera de horario',false,false,'203.0.113.45','media','nuevo',interval '90 minutes'),
 ('Colegio San Martín','caida_servicio','Plataforma educativa','Sitio caído durante toda la mañana',false,true,null,'alta','cerrado',interval '2 days'),
 ('Registro Civil Zona Norte','filtracion','Base de ciudadanos','Archivo con datos personales publicado en un foro',true,true,null,'critica','nuevo',interval '30 minutes')
) as v(organismo,tipo,sistema,descr,dp,sc,ind,prio,estado,hace);

alter table public.reportes enable trigger antes_de_insertar;

-- Para borrar solo los datos de demostración:
-- delete from public.reportes where descripcion like '[DEMO]%';