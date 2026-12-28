/** Borrador de traducción íntegra al español, no aprobado. Solo para pruebas. */
export const legalTranslationDraftsEsTestOnly = Object.freeze({
  locale: "es" as const,
  testOnly: true as const,
  approvalStatus: "UNAPPROVED" as const,
  privacyPolicy: String.raw`Política de privacidad de Patternly

Entrada en vigor: {{privacy.effectiveDate}}. Versión {{documentVersion}}. Esta Política explica cómo {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, con domicilio en {{privacy.controllerAddress}} (el «Responsable del tratamiento»), trata datos personales en Patternly.

1. Responsable del tratamiento y contacto

Responsable del tratamiento: {{privacy.controllerLegalName}}, {{privacy.controllerBusinessForm}}, {{privacy.controllerAddress}}. Contacto de privacidad: {{privacy.privacyEmail}}; teléfono: {{privacy.controllerPhone}}. {{privacy.dpoContact}}.

2. Ámbito y política de edad

Esta Política se aplica a la aplicación móvil, la cuenta y los servicios de sincronización, el sitio web de Patternly y los canales de asistencia o de informes de contenido. El aprendizaje como invitado sin cuenta puede estar disponible para usuarios menores. La creación de cuentas por el propio usuario y la sincronización en la nube están limitadas a personas de 18 años o más; Patternly no ofrece ningún proceso de consentimiento de padres o tutores. El sitio web de Patternly no utiliza cookies de analítica ni de publicidad. El proveedor de alojamiento trata datos técnicos de las solicitudes, como la dirección IP, para servir las páginas y protegerlas. La página de eliminación de la cuenta, cuando esté disponible, le permite iniciar sesión (con correo electrónico y contraseña, con Google o, si se ofrece, con Apple) sin que la sesión quede guardada en el navegador, y almacena en este una única entrada técnica hasta que finaliza la eliminación.

3. Datos guardados en su dispositivo

El uso como invitado o con una cuenta puede guardar en el dispositivo un identificador de instalación, un identificador del conjunto de datos local, la ruta seleccionada, objetivos, ajustes, sesiones de aprendizaje, respuestas, resultados, cola de repaso, estado de recuperación, programación de notificaciones y cola de informes de contenido pendientes de envío. Los recordatorios locales se programan en el dispositivo; Patternly actualmente no registra un token de notificaciones push en el servidor.

Los datos locales de aprendizaje están protegidos por los controles de almacenamiento del dispositivo que utiliza Patternly. Los datos que permanecen exclusivamente en el dispositivo no se envían al Responsable del tratamiento, salvo que cree una cuenta y sincronice un registro permitido, envíe un informe o utilice otra función de red.

4. Datos de cuenta y autenticación

Para una cuenta, Patternly trata identificadores de usuario de Firebase y Patternly, dirección de correo electrónico, estado de verificación, proveedor de autenticación y marcas de tiempo de seguridad con el fin de crear y proteger la cuenta, autenticar solicitudes, sincronizar datos admitidos, recuperar el acceso y evitar abusos. Las bases jurídicas son la ejecución del contrato de servicio y el interés legítimo del Responsable del tratamiento en la seguridad del servicio; las obligaciones legales se aplican cuando se exige conservar registros. Facilitar una dirección de correo electrónico es voluntario, pero sin ella no puede crear una cuenta ni utilizar la sincronización; sin cuenta puede seguir aprendiendo como invitado.

Google y Firebase tratan datos de autenticación y de atestación del dispositivo conforme a sus propias condiciones. Si «Iniciar sesión con Apple» está disponible en una versión futura de iOS y usted elige ese método, Apple también puede tratar datos de autenticación conforme a sus propias condiciones. A efectos del artículo 14 del RGPD, estos proveedores pueden ser fuentes de las que Patternly reciba identificadores de identidad y proveedor, una dirección de correo y un nombre cuando se devuelvan, así como señales de atestación del dispositivo o de seguridad. Si elige «Iniciar sesión con Apple», Patternly solicita los permisos de correo y nombre y limita su uso a los campos devueltos para la autenticación y el funcionamiento de la cuenta.

5. Datos de aprendizaje y sincronización

Cuando se activa la sincronización, Patternly envía a sus servidores la ruta seleccionada y registros de aprendizaje completados, como resúmenes de sesiones, resultados, respuestas, estado de repaso, versiones, marcas de tiempo e identificadores del dispositivo o del conjunto de datos. Las sesiones sin terminar, los temporizadores, las preferencias y los ajustes de notificación no se sincronizan. La finalidad y la base jurídica son prestar el servicio de sincronización de la cuenta y mantener su integridad.

El progreso de aprendizaje se conserva mientras exista la cuenta y se elimina mediante el proceso de eliminación de la cuenta, con sujeción a las pruebas limitadas de eliminación descritas más adelante. Los metadatos de operaciones de sincronización completadas se conservan durante {{privacy.completedSyncOperationRetentionDays}} días después de su finalización.

6. Informes de contenido y comunicaciones

Un informe de contenido puede incluir una categoría, una descripción libre opcional, un identificador aleatorio de envío, identificadores de contenido y paquete, ruta, idioma, versión de la aplicación, plataforma, hora y un token de App Check o de atestación del dispositivo. El formulario de informes de contenido no adjunta una cuenta ni un correo electrónico de contacto. Aun así, una descripción libre puede incluir datos personales. El servidor recibe la dirección IP de conexión y la convierte en un identificador unidireccional de limitación de frecuencia, utilizado únicamente para limitar los informes repetidos. No incluya contraseñas ni información sensible innecesaria.

Los informes se tratan para mejorar el contenido y proteger el canal de informes. La base jurídica es el interés legítimo del Responsable del tratamiento, conforme al artículo 6, apartado 1, letra f), del RGPD, en mantener la exactitud del contenido y proteger el canal de informes; usted puede oponerse conforme al artículo 21 del RGPD. Todos los informes de contenido se conservan durante {{privacy.contentReportRetentionDays}} días desde su recepción. El identificador unidireccional derivado de la IP se utiliza para limitar cuántos informes pueden enviarse en un intervalo de {{privacy.reportRateLimitIdentifierRetentionSeconds}} segundos (una hora). Cada nuevo informe aceptado que no sea un duplicado hace que el identificador caduque {{privacy.reportRateLimitIdentifierRetentionSeconds}} segundos después de su recepción. Los registros caducados se eliminan automáticamente, lo que puede producirse con cierto retraso. Un informe aceptado localmente se elimina cuando el servidor confirma su recepción. Un informe no confirmado en la cola local se elimina automáticamente al cabo de {{privacy.localReportOutboxRetentionDays}} días.

7. Seguridad y datos técnicos

Patternly utiliza tokens de autenticación, App Check o señales de atestación del dispositivo, metadatos de solicitudes, identificadores de limitación de frecuencia derivados mediante funciones resumen (hash) de datos de red o de correo electrónico, registros operativos y eventos de seguridad para proteger cuentas, investigar fallos y prevenir abusos. Patternly no utiliza SDK de publicidad ni de seguimiento entre aplicaciones, SDK externo general de analítica de producto ni SDK externo de informes de fallos. Si se ofrece una suscripción, RevenueCat trata el historial de compras para gestionarla y facilita al Responsable del tratamiento estadísticas agregadas de suscripciones, según se describe en la sección 8.

Los registros operativos se conservan durante {{privacy.operationalLogRetentionDays}} días y los registros de seguridad durante {{privacy.securityLogRetentionDays}} días. Patternly elimina de los registros de producción las credenciales y el contenido de las solicitudes. Esta versión ya no crea ni copia códigos de recuperación de cuenta. Un código copiado por una versión anterior puede permanecer en el portapapeles del sistema. Si su marcador de limpieza sigue presente, Patternly intenta borrar el código coincidente al vencimiento registrado, {{privacy.clipboardRecoveryCodeRetentionMinutes}} minutos después de copiarlo, cuando el sistema operativo lo permite. No elimina contenido copiado después; esto no garantiza que se hayan borrado todas las copias históricas.

8. Encargados del tratamiento, destinatarios y transferencias

Patternly utiliza los siguientes proveedores de servicios como encargados del tratamiento: {{privacy.activeCloudProcessors}}. Los correos electrónicos transaccionales se envían a través de {{privacy.emailDeliveryProvider}}. La base de datos y los servidores de Patternly están alojados en {{privacy.hostingRegions}}. Responsables del tratamiento independientes que reciben datos: {{privacy.activeIndependentRecipients}}. {{privacy.internationalTransferSafeguards}}

{{privacy.revenueCatStatus}}. Si se ofrece una suscripción y usted la compra mediante Google Play, Patternly recibe a través de RevenueCat, vinculados a su cuenta: el producto comprado, el estado del derecho de acceso, información sobre la renovación y el vencimiento, información sobre cancelaciones y reembolsos, y un identificador de la transacción. Patternly registra además su confirmación de compra (versión de las Condiciones, producto, precio mostrado, idioma, hora, su solicitud de que el servicio comience de inmediato y su reconocimiento de que perderá su derecho de desistimiento cuando el servicio se haya prestado por completo). Estos datos se utilizan para prestar Premium y tramitar reclamaciones y reembolsos (artículo 6, apartado 1, letra b), del RGPD) y, cuando la legislación fiscal o contable exija llevar registros, para conservarlos (artículo 6, apartado 1, letra c), del RGPD). RevenueCat también facilita al Responsable del tratamiento estadísticas agregadas de suscripciones, como el número de suscripciones activas; ello se basa en el interés legítimo del Responsable del tratamiento en comprender cómo se utiliza el servicio (artículo 6, apartado 1, letra f), del RGPD), y usted puede oponerse. La conservación se describe en la sección 14. Google puede conservar de forma independiente registros de transacciones y suscripciones. Eliminar una cuenta de Patternly no cancela una suscripción de Google Play ni suprime los registros de los que Google sea responsable independiente. Patternly revisa sus encargados del tratamiento, destinatarios y acuerdos de transferencia cuando cambian los proveedores o sus ubicaciones de tratamiento.

9. Conservación y eliminación de la cuenta

Los datos de la cuenta y del aprendizaje sincronizado se conservan mientras la cuenta esté activa, salvo que se aplique un plazo menor o una solicitud válida anterior. La eliminación de la cuenta suprime los datos de la cuenta, las asociaciones de identidad y la cuenta de autenticación. Al eliminar la cuenta, los informes de contenido anteriores que estuvieran vinculados a ella se desvinculan. Si más adelante obtiene una suscripción a través de una tienda de aplicaciones, eliminar la cuenta no cancela por sí mismo esa suscripción.

Tras la eliminación, Patternly conserva un seudónimo unidireccional generado con una clave (un marcador transformado que no puede volver a convertirse en su identificador sin una clave secreta) únicamente para evitar la restauración accidental de la cuenta eliminada, durante {{privacy.deletionTombstoneRetentionDays}} días desde la eliminación original, sin renovar ese plazo. Sigue siendo un dato personal y no es anónimo, aunque no se conserva el identificador original del proveedor de inicio de sesión. Su base jurídica es el interés legítimo del Responsable del tratamiento conforme al artículo 6, apartado 1, letra f), del RGPD; puede oponerse a este tratamiento conforme al artículo 21 del RGPD escribiendo a {{privacy.privacyEmail}}. Una prueba mínima de que la eliminación se completó, que contiene un identificador opaco de la operación y de la confirmación, la fecha y el resultado, puede conservarse durante {{privacy.deletionEvidenceRetentionMonths}} meses naturales desde su finalización para verificar la operación mediante el número de confirmación que facilite el usuario. No contiene ningún historial de aprendizaje. Su base jurídica es el interés legítimo del Responsable del tratamiento, conforme al artículo 6, apartado 1, letra f), del RGPD, en poder demostrar que la eliminación se llevó a cabo, en consonancia con el principio de responsabilidad proactiva del artículo 5, apartado 2, del RGPD; también puede oponerse a este tratamiento. Patternly no conserva ningún registro general contra el fraude después de la eliminación. {{privacy.backupPurgeDisclosure}}

10. Sus derechos

Con sujeción a la legislación aplicable, puede solicitar el acceso y la información exigida por el artículo 15 del RGPD, la rectificación, la supresión, la limitación y la portabilidad, u oponerse al tratamiento basado en intereses legítimos (véase más adelante). Patternly utiliza el consentimiento como base jurídica únicamente para los totales de uso de la aplicación descritos en la sección 13; puede retirar su consentimiento en cualquier momento sin que ello afecte a la licitud del tratamiento anterior. Contacto: {{privacy.privacyEmail}}. Las solicitudes normalmente son gratuitas. Patternly puede verificar su identidad y debe responder en el plazo de un mes; cuando la ley lo permita, podrá ampliar ese plazo hasta dos meses más, tras notificárselo dentro del primer mes y explicar los motivos. Toda denegación debe estar motivada e indicar las opciones de reclamación y recurso judicial.

Derecho de oposición. Puede oponerse en cualquier momento, por motivos relacionados con su situación particular, al tratamiento basado en los intereses legítimos del Responsable del tratamiento (artículo 6, apartado 1, letra f), del RGPD) enumerados en la sección 13, en particular: la seguridad de la cuenta y del servicio y la prevención de abusos, los informes de contenido, el marcador de eliminación de la cuenta, la prueba de que la eliminación se completó, el registro de la versión de las Condiciones que aceptó, las pruebas conservadas para reclamaciones legales y, si se ofrece una suscripción, las estadísticas agregadas de suscripciones. Escriba a {{privacy.privacyEmail}}. Patternly dejará entonces de tratar los datos, salvo que acredite motivos legítimos imperiosos que prevalezcan sobre sus intereses, derechos y libertades, o que el tratamiento sea necesario para la formulación, el ejercicio o la defensa de reclamaciones.

Patternly puede pedir información adicional cuando no pueda identificarle sin ella, por ejemplo cuando usted aprende como invitado. Puede presentar una reclamación ante {{privacy.supervisoryAuthority}} u otra autoridad competente y solicitar la tutela judicial. Patternly no adopta decisiones basadas únicamente en el tratamiento automatizado que produzcan efectos jurídicos o efectos significativos similares.

11. Cambios y constancia de versión

Cada Política publicada tiene una fecha de entrada en vigor y una versión inmutable. Los cambios sustanciales se comunicarán cuando la ley lo exija. Mientras exista la cuenta, Patternly conserva un registro del idioma, la versión, la hora y el alcance de lo que el usuario de la cuenta aceptó o declaró haber leído (sección 14).

12. Datos del Responsable del tratamiento

{{privacy.registrationNumber}}. {{privacy.taxIdentifier}}. Zona en la que se ofrece Patternly: {{privacy.distributionTerritories}}.

13. Finalidades del tratamiento y bases jurídicas

{{privacy.processingRegisterDisclosure}}

14. Plazos de conservación detallados

{{privacy.retentionRegisterDisclosure}}`,
  termsOfService: String.raw`Condiciones del servicio de Patternly

Entrada en vigor: {{terms.effectiveDate}}. Versión {{documentVersion}}. Estas Condiciones son el acuerdo entre usted y el operador de Patternly (el «Operador») para el uso de Patternly. El Operador es {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}, {{terms.operatorRegisteredAddress}}.

1. Aceptación de estas Condiciones

Al crear una cuenta o utilizar de otro modo servicios de Patternly asociados a una cuenta, acepta estas Condiciones y reconoce la Política de privacidad independiente. Si no está de acuerdo, no cree una cuenta. El uso como invitado que no requiera aceptación sigue sujeto a la legislación aplicable y a las normas necesarias para que la aplicación funcione de forma segura.

2. Requisitos

Para crear una cuenta debe tener al menos {{terms.minimumUserAge}} años. Patternly no ofrece ningún proceso de consentimiento de padres o tutores, por lo que los usuarios de menor edad no pueden crear una cuenta. La regla de edad se aplica a {{terms.minimumUserAgeScope}}. Debe proporcionar información de cuenta exacta y mantener seguras sus credenciales de acceso.

3. El servicio

Patternly es una herramienta de aprendizaje independiente para practicar entrevistas técnicas y temas relacionados con certificaciones. No es un proveedor oficial de certificaciones, autoridad examinadora, agencia de contratación ni escuela, y no garantiza empleo, resultados de exámenes ni competencia profesional.

Las funciones y el contenido pueden cambiar a medida que mejora el servicio. Los cambios sustanciales que afecten a un servicio de pago activo o a sus derechos legales se comunicarán conforme a la legislación aplicable.

4. Uso como invitado y cuentas

Algunas funciones pueden utilizarse como invitado y guardar datos en el dispositivo. Una cuenta puede permitir la recuperación y sincronización de datos admitidos. Usted es responsable de las actividades en su cuenta que se deban a que no haya mantenido seguras sus credenciales de acceso. No es responsable de las actividades de terceros que no habría podido evitar actuando con una diligencia razonable. Comunique sin demora cualquier acceso no autorizado.

El contrato del servicio de cuenta se celebra por tiempo indefinido y continúa hasta que usted o el Operador lo resuelvan de acuerdo con estas Condiciones. La eliminación de su cuenta de Patternly pone fin al contrato de cuenta. Si más adelante compra una suscripción mediante Google Play, eliminar la cuenta no cancela por sí misma esa suscripción.

Puede eliminar su cuenta mediante el proceso disponible en la aplicación. La Política de privacidad explica los datos afectados, los plazos de conservación y los límites de la eliminación.

5. Licencia de la aplicación y del contenido

Durante la vigencia del contrato, el Operador le concede un derecho personal, no exclusivo e intransferible para utilizar el servicio y su contenido con fines de aprendizaje propio, sujeto a estas Condiciones y a la legislación aplicable. Patternly y sus contenidos originales están protegidos por la legislación sobre propiedad intelectual.

Para una aplicación obtenida a través de Apple, el contrato de licencia de usuario final estándar de Apple para aplicaciones (Apple Standard Licensed Application End User License Agreement) se aplica por separado a la licencia de la aplicación, salvo que el Operador facilite en App Store su propio contrato de licencia para la aplicación. Estas Condiciones rigen el servicio de Patternly y no sustituyen las condiciones obligatorias de Apple.

6. Uso aceptable

No haga un uso indebido del servicio, no interfiera en su seguridad ni funcionamiento, no acceda a la cuenta de otra persona, no automatice el acceso fuera de las funciones admitidas, no eluda controles de acceso, no extraiga ni redistribuya partes sustanciales del contenido y no utilice Patternly infringiendo la ley o derechos de terceros.

Puede citar fragmentos limitados cuando la ley lo permita, pero sin autorización escrita no puede volver a publicar el banco de preguntas ni vender el acceso al contenido de Patternly.


7. Premium y suscripciones

Las nuevas compras de Premium están actualmente deshabilitadas, por lo que no hay una oferta de pago vigente. Si las compras se habilitan más adelante, la oferta prevista es {{terms.premiumProductName}} (identificador de producto {{terms.premiumProductIdentifier}}), un servicio digital mensual con renovación automática y sin periodo de prueba. El precio previsto en Polonia, impuestos aplicables incluidos, es de {{terms.premiumPriceIncludingTaxes}} por {{terms.premiumBillingPeriod}}, y está previsto que cada renovación cueste {{terms.premiumRenewalPriceIncludingTaxes}} por {{terms.premiumBillingPeriod}}. Estos precios son una previsión, no una oferta vigente; los precios de otros países no están confirmados. Antes de que pueda comprar, la pantalla de compra mostrará el vendedor, el precio vigente para su país, el periodo de renovación, qué incluye Premium, cómo y cuándo se paga, cuándo comienza el servicio y que al realizar el pedido se contrae una obligación de pago. {{terms.premiumServiceScope}}

{{terms.merchantOfRecord}}. Si más adelante se ofrece una suscripción y usted la compra mediante Google Play, Google proporciona el canal de pago y gestión de suscripciones de esa tienda; esto no elimina la responsabilidad del Operador por la conformidad de Patternly ni sus derechos legales frente al comerciante responsable.

Toda suscripción se renovará únicamente en las condiciones claramente mostradas antes de la compra. Si más adelante compra una mediante Google Play, podrá detener futuras renovaciones en los ajustes de suscripciones de Google Play, y eliminar la aplicación o su cuenta de Patternly no cancelará esa suscripción de Google Play. Un aumento sustancial del precio nunca se acepta por el mero hecho de seguir utilizando Patternly; requiere el mecanismo legal aplicable de consentimiento afirmativo, nueva compra o renovación.

Si más adelante compra una suscripción mediante Google Play, Google puede tramitar reembolsos de transacciones en su plataforma. Aun así, puede dirigir al Operador las reclamaciones sobre el servicio de Patternly, su conformidad o los recursos legales de consumidores.

El acceso a Premium comienza inmediatamente después de la compra solo si usted solicita expresamente, en un paso aparte, que el servicio empiece antes de que finalice el plazo de desistimiento de 14 días; esta opción nunca aparece marcada de antemano. Si desiste después de que el servicio haya empezado, puede que tenga que pagar un importe proporcional por el servicio prestado hasta el desistimiento, cuando la legislación imperativa lo permita. En ese mismo paso, también reconoce que perderá su derecho de desistimiento cuando el servicio se haya prestado por completo. El mero inicio del servicio no le priva de este derecho. En todo lo demás, su derecho legal de desistimiento no varía. Puede presentar una reclamación en cualquier momento; el plazo de 14 días no limita las reclamaciones.


8. Disponibilidad y cambios

El Operador procura mantener Patternly disponible, pero no promete un acceso ininterrumpido o sin errores. El mantenimiento, los incidentes de seguridad, las interrupciones de proveedores, las limitaciones del dispositivo o los requisitos legales pueden interrumpir funciones. Es posible que los datos sin conexión y sincronizados no estén siempre disponibles de forma idéntica.

Si se retira sustancialmente una función de pago, el Operador ofrecerá cualquier solución exigida por la legislación de consumo aplicable y las normas de la plataforma de compra.

9. Informes y comunicaciones

Si envía un informe de contenido o un mensaje de asistencia, confirma que es lícito y que no incluye deliberadamente material que no tenga derecho a compartir. Conserva sus derechos sobre el mensaje y permite al Operador utilizarlo únicamente cuando sea necesario para revisar el informe, ayudarle, proteger el servicio y cumplir obligaciones legales. La Política de privacidad explica el tratamiento de datos relacionado.

10. Suspensión y resolución del contrato

Puede dejar de utilizar Patternly y eliminar su cuenta en cualquier momento. Si más adelante se ofrece una suscripción en una plataforma, puede que tenga que cancelarla por separado a través de esa plataforma. El Operador solo puede restringir el acceso de forma proporcional por incumplimiento sustancial, amenaza de seguridad verificada, uso ilícito, impago o requisito jurídico vinculante. El Operador solo puede resolver el contrato de cuenta por un incumplimiento sustancial que usted no haya subsanado tras ser requerido para ello, por uso ilícito o porque vaya a dejar de prestarse el servicio de Patternly. El Operador le avisará con al menos 30 días de antelación en un soporte duradero, salvo que la ley le obligue a actuar antes, y le reembolsará cualquier importe pagado por el periodo posterior a la resolución.

Salvo que sea necesaria una actuación inmediata para evitar daños o cumplir la ley, el Operador explicará el motivo, avisará con antelación razonable y le dará la oportunidad de subsanar el incumplimiento. Puede recurrir a través de {{terms.complaintEmail}}. El acceso se restablecerá cuando desaparezca el motivo. La suspensión no elimina los derechos legales de conformidad, reembolso, devolución de datos, reclamación o cancelación. Si más adelante compra una suscripción mediante Google Play, la suspensión no detendrá por sí misma futuras renovaciones de esa suscripción.

11. Responsabilidad y derechos legales

Patternly ofrece apoyo al aprendizaje, no asesoramiento profesional, laboral, de exámenes, jurídico, financiero ni de otra actividad regulada. Usted sigue siendo responsable de las decisiones tomadas mediante el servicio y de comprobar los requisitos con la autoridad oficial pertinente.

En general, el Operador no excluye ni limita la responsabilidad impuesta por normas imperativas. Nada de estas Condiciones restringe los derechos relativos a la conformidad de servicios digitales, actualizaciones necesarias, reducción del precio, desistimiento, resolución del contrato, reembolso, gestión de reclamaciones, lesiones personales, dolo, negligencia grave ni cualquier otra responsabilidad que no pueda limitarse legalmente.

12. Servicios de terceros

Patternly puede depender de Google y de proveedores de autenticación, alojamiento, notificaciones y facturación. Sus propias condiciones pueden regir su relación con ellos. Las referencias a proveedores de certificación y propietarios de tecnologías identifican temas de aprendizaje y no implican patrocinio ni respaldo.

13. Legislación aplicable y litigios

Estas Condiciones se rigen por {{terms.governingLaw}}. Si usted es un consumidor con residencia habitual en otro país del Espacio Económico Europeo, esta elección de la ley aplicable no le priva de la protección que le proporcionan las disposiciones imperativas de la ley de ese país. La competencia judicial se determina conforme a {{terms.competentCourts}}, sin privarle de las protecciones imperativas de los consumidores ni del derecho a presentar una reclamación ante un tribunal disponible conforme a la legislación aplicable en su lugar de residencia.

Antes de presentar una reclamación formal, puede ponerse en contacto con el Operador para que examine el asunto. Esto no limita su derecho legal a presentar una reclamación, dirigirse a la autoridad competente, recurrir a la resolución alternativa de litigios o acudir a los tribunales.

14. Cambios del servicio, del precio y de las Condiciones

El Operador solo puede cambiar el servicio digital sin coste adicional por un motivo válido indicado aquí: cumplimiento legal, seguridad, interoperabilidad, corrección de defectos o mejora de funciones sin reducir el alcance contratado del servicio de pago. Todo cambio desfavorable se explicará en un soporte duradero con al menos 30 días de antelación, salvo que la ley o una amenaza de seguridad urgente exijan estrictamente un cambio inmediato.

Si ese cambio afecta negativamente a su acceso al servicio o a su uso, y el efecto no es de importancia menor, puede resolver el contrato sin coste alguno en los 30 días siguientes a la recepción del aviso o al cambio, lo que ocurra más tarde, salvo que el Operador le permita conservar sin coste adicional la versión sin cambios y conforme. Los cambios sustanciales de precio requieren el mecanismo aplicable de consentimiento afirmativo, nueva compra o renovación; continuar utilizando el servicio no constituye consentimiento tácito.

El Operador solo puede modificar estas Condiciones por alguno de estos motivos: un cambio legislativo, o una decisión vinculante de una autoridad o un tribunal, que afecte al servicio; un cambio en el funcionamiento del servicio o en las funciones que ofrece; un cambio de proveedores o de canales de venta; la seguridad o la prevención de abusos; o la corrección de errores y de redacciones poco claras. El Operador le informará de la nueva versión por correo electrónico o en la aplicación, en un soporte duradero, al menos 14 días antes de su entrada en vigor, con un resumen de los cambios. Si no acepta la nueva versión, puede resolver el contrato antes de que entre en vigor eliminando su cuenta y, si tiene una suscripción, cancelando su renovación. La versión que aceptó sigue a su disposición en un soporte duradero.

15. Celebración del contrato y constancia duradera

Antes de que cree una cuenta o realice una compra, estas Condiciones y la información precontractual exigida están disponibles gratuitamente en un formato que puede guardar. El contrato se celebra cuando usted realiza una acción inequívoca que acepta la versión identificada. Todo botón de pedido de pago indica que al realizar el pedido se contrae una obligación de pago.

El Operador confirma las compras en un soporte duradero y conserva un registro de la versión de las Condiciones, la oferta, el precio, las condiciones de renovación, la hora, el idioma y los consentimientos asociados a la transacción.

16. Requisitos técnicos

{{terms.technicalRequirements}}. Se necesita conexión a Internet para autenticar la cuenta, sincronizar y comunicarse con el Operador. Si se habilitan compras en una tienda, también se necesitará conexión para comprarlas o restaurarlas. Las funciones sin conexión disponibles pueden limitarse a los datos que ya estén en el dispositivo.

{{terms.supportCommitment}}. Las actualizaciones necesarias de seguridad y conformidad se proporcionarán durante el periodo exigido por el contrato y la legislación imperativa.

17. Desistimiento del consumidor

Si es un consumidor con derecho, normalmente dispone de 14 días para desistir de un contrato a distancia sin indicar un motivo. Envíe una declaración inequívoca a {{terms.withdrawalEmail}} o a la dirección postal del Operador antes de que venza el plazo. Puede indicar: «Por la presente desisto del contrato relativo a [servicio], pedido el [fecha], nombre, dirección, fecha y firma si se envía en papel». Este modelo es opcional.

18. Conformidad del servicio digital

Patternly debe ajustarse a su descripción, al alcance acordado del servicio de pago, su funcionalidad, compatibilidad, accesibilidad, continuidad, seguridad y las actualizaciones que razonablemente pueda esperar conforme al contrato y a la legislación imperativa. Comunique cualquier falta de conformidad a {{terms.complaintEmail}}. Puede exigir que se restablezca la conformidad en un plazo razonable y sin inconvenientes importantes.

Cuando se cumplan los requisitos legales, puede solicitar al comerciante responsable una reducción proporcional del precio o resolver el contrato y obtener el reembolso correspondiente. Si compró mediante Google Play, sus herramientas de transacciones no sustituyen estos recursos.

19. Reclamaciones

Envíe una reclamación a {{terms.complaintEmail}} o a la dirección postal del Operador. Cuando sea posible, identifique la cuenta o transacción, describa el problema y la solución solicitada, y no envíe contraseñas. El Operador confirmará la recepción en un soporte duradero y responderá en un plazo de 14 días desde su recepción, salvo que se aplique un plazo imperativo menor. Los 14 días para responder no son un plazo para presentar la reclamación.

20. Datos tras la resolución del contrato

Cuando la legislación aplicable le conceda el derecho a recuperar contenido no personal que haya proporcionado o creado, solicítelo a través de {{terms.complaintEmail}}. El Operador proporciona el contenido correspondiente de forma gratuita, sin impedimentos, en un plazo razonable y en un formato legible por máquina de uso común, sujeto a las excepciones legales.

21. Resolución extrajudicial de litigios

Esta sección se refiere a la resolución extrajudicial de litigios en materia de consumo (resolución alternativa de litigios, RAL). {{terms.adrPosition}}. {{terms.adrEntity}}. Esto no limita su derecho a dirigirse a una autoridad de consumo o a un tribunal.

22. Operador y contacto

Operador: {{terms.operatorLegalName}}, {{terms.operatorBusinessForm}}. Dirección: {{terms.operatorRegisteredAddress}}. Correo electrónico: {{terms.operatorEmail}}. Teléfono: {{terms.operatorPhone}}.

Zona en la que se ofrece Patternly: {{terms.distributionTerritories}}. {{terms.operatorRegistrationNumber}}. {{terms.operatorTaxIdentifier}}.`,
});
