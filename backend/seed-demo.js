// Script para crear un engagement de ejemplo con 20 findings
// Ejecutar: node seed-demo.js

const axios = require('axios');
require('dotenv').config();

const API = 'http://localhost:4000/api';

const findings = [
  // TA0043 Reconnaissance
  { title: 'Escaneo de puertos con Nmap sobre DMZ', technique: 'T1595', tactic: 'TA0043', severity: 'medium', detected: true, detectionMethod: 'Alerta IDS Suricata por escaneo SYN', tools: ['Nmap', 'Masscan'], procedure: 'Se realizó un escaneo SYN de los rangos de la DMZ (10.0.1.0/24) para identificar servicios expuestos.' },
  { title: 'Recolección de emails corporativos via OSINT', technique: 'T1589', tactic: 'TA0043', severity: 'low', detected: false, detectionMethod: '', tools: ['theHarvester', 'Hunter.io'], procedure: 'Recolección de direcciones de correo del dominio objetivo usando fuentes públicas.' },

  // TA0001 Initial Access
  { title: 'Phishing con documento Word malicioso (macro VBA)', technique: 'T1566', tactic: 'TA0001', severity: 'high', detected: true, detectionMethod: 'Sandbox de correo Proofpoint detectó macro maliciosa', tools: ['GoPhish', 'Macro Pack'], procedure: 'Envío de correo de spearphishing con adjunto .docm conteniendo macro que descarga beacon de Cobalt Strike.' },
  { title: 'Acceso inicial con credenciales válidas de VPN', technique: 'T1078', tactic: 'TA0001', severity: 'critical', detected: false, detectionMethod: '', tools: ['Credenciales filtradas'], procedure: 'Uso de credenciales obtenidas de breach público para acceder a la VPN corporativa.' },

  // TA0002 Execution
  { title: 'Ejecución de payload via PowerShell ofuscado', technique: 'T1059', tactic: 'TA0002', severity: 'high', detected: true, detectionMethod: 'EDR CrowdStrike detectó ejecución sospechosa de PowerShell', tools: ['PowerShell', 'Invoke-Obfuscation'], procedure: 'Ejecución de beacon Cobalt Strike via PowerShell con ofuscación Base64 y concatenación de strings.' },
  { title: 'Ejecución por usuario al abrir documento trampa', technique: 'T1204', tactic: 'TA0002', severity: 'medium', detected: false, detectionMethod: '', tools: ['Documento .docm'], procedure: 'El usuario abrió el documento adjunto y habilitó las macros, ejecutando el payload.' },

  // TA0003 Persistence
  { title: 'Tarea programada para persistencia de beacon', technique: 'T1053', tactic: 'TA0003', severity: 'high', detected: true, detectionMethod: 'Sysmon Event ID 1 correlacionado con Sigma rule', tools: ['schtasks.exe', 'Cobalt Strike'], procedure: 'Creación de tarea programada que ejecuta el beacon cada 15 minutos al inicio de sesión.' },
  { title: 'Creación de cuenta local de backdoor', technique: 'T1136', tactic: 'TA0003', severity: 'critical', detected: true, detectionMethod: 'Alerta SIEM por creación de cuenta fuera de horario', tools: ['net.exe'], procedure: 'net user svc_backup P@ssw0rd123 /add && net localgroup administrators svc_backup /add' },

  // TA0004 Privilege Escalation
  { title: 'Explotación de PrintNightmare para SYSTEM', technique: 'T1068', tactic: 'TA0004', severity: 'critical', detected: false, detectionMethod: '', tools: ['CVE-2021-34527 exploit', 'Impacket'], procedure: 'Explotación de vulnerabilidad PrintNightmare (CVE-2021-34527) para obtener privilegios SYSTEM en el DC.' },
  { title: 'Inyección de DLL en proceso lsass', technique: 'T1055', tactic: 'TA0004', severity: 'high', detected: true, detectionMethod: 'EDR detectó acceso sospechoso a lsass.exe', tools: ['Cobalt Strike', 'Custom DLL'], procedure: 'Inyección de DLL reflectiva en el proceso lsass.exe para ejecución en contexto SYSTEM.' },

  // TA0005 Defense Evasion
  { title: 'Borrado de logs de seguridad de Windows', technique: 'T1070', tactic: 'TA0005', severity: 'high', detected: true, detectionMethod: 'SIEM alertó por Event ID 1102 (log cleared)', tools: ['wevtutil.exe'], procedure: 'wevtutil cl Security para borrar las evidencias de acceso.' },
  { title: 'Renombrado de binario malicioso como svchost', technique: 'T1036', tactic: 'TA0005', severity: 'medium', detected: false, detectionMethod: '', tools: ['cmd.exe'], procedure: 'Copia del beacon a C:\\Windows\\Temp\\svchost.exe para evadir detección por nombre.' },

  // TA0006 Credential Access
  { title: 'Volcado de hashes con Mimikatz (sekurlsa)', technique: 'T1003', tactic: 'TA0006', severity: 'critical', detected: true, detectionMethod: 'EDR CrowdStrike bloqueó acceso a LSASS', tools: ['Mimikatz', 'Cobalt Strike'], procedure: 'privilege::debug + sekurlsa::logonpasswords para volcar credenciales en memoria.' },
  { title: 'Fuerza bruta contra servicio RDP expuesto', technique: 'T1110', tactic: 'TA0006', severity: 'medium', detected: true, detectionMethod: 'Alerta por múltiples intentos fallidos (Event ID 4625)', tools: ['Hydra', 'Crowbar'], procedure: 'Ataque de diccionario contra el servicio RDP del servidor de ficheros con lista de contraseñas comunes.' },

  // TA0007 Discovery
  { title: 'Enumeración de información del sistema', technique: 'T1082', tactic: 'TA0007', severity: 'low', detected: false, detectionMethod: '', tools: ['systeminfo', 'whoami'], procedure: 'Ejecución de systeminfo, whoami /all, ipconfig /all para reconocimiento del host comprometido.' },
  { title: 'Descubrimiento de configuración de red', technique: 'T1016', tactic: 'TA0007', severity: 'low', detected: false, detectionMethod: '', tools: ['ipconfig', 'route print'], procedure: 'Mapeo de la topología de red interna desde el host comprometido.' },

  // TA0008 Lateral Movement
  { title: 'Movimiento lateral via PsExec hacia DC', technique: 'T1021', tactic: 'TA0008', severity: 'critical', detected: true, detectionMethod: 'Sysmon + Sigma rule para creación de servicio remoto', tools: ['Impacket psexec', 'Cobalt Strike'], procedure: 'Uso de psexec con hash NTLM para obtener shell en el Domain Controller.' },

  // TA0009 Collection
  { title: 'Captura de pantalla del escritorio del CFO', technique: 'T1113', tactic: 'TA0009', severity: 'high', detected: false, detectionMethod: '', tools: ['Cobalt Strike screenshot'], procedure: 'Captura periódica de screenshots del escritorio para obtener información financiera sensible.' },

  // TA0010 Exfiltration
  { title: 'Exfiltración de datos por canal C2 encriptado', technique: 'T1041', tactic: 'TA0010', severity: 'critical', detected: false, detectionMethod: '', tools: ['Cobalt Strike', 'DNS tunneling'], procedure: 'Exfiltración de 2.3GB de datos financieros a través del canal C2 usando HTTPS sobre dominio de fachada.' },

  // TA0011 Command and Control
  { title: 'C2 via HTTPS con domain fronting en CDN', technique: 'T1071', tactic: 'TA0011', severity: 'high', detected: false, detectionMethod: '', tools: ['Cobalt Strike', 'CloudFront'], procedure: 'Comunicación C2 via HTTPS utilizando domain fronting a través de AWS CloudFront para evadir inspección TLS.' },
];

async function main() {
  try {
    // 1. Login
    console.log('Autenticando...');
    const loginRes = await axios.post(`${API}/auth/login`, {
      username: 'admin',
      password: 'UchiM@ttack2026!'
    });
    const token = loginRes.data.accessToken || loginRes.data.token;
    const headers = { Authorization: `Bearer ${token}` };
    console.log('OK');

    // 2. Crear engagement
    console.log('Creando engagement de ejemplo...');
    const engRes = await axios.post(`${API}/engagements`, {
      name: 'Demo Purple Team - Banco Nacional',
      client: {
        name: 'Banco Nacional S.A.',
        contactName: 'Carlos Mendoza (CISO)',
        contactEmail: 'cmendoza@banconacional.com'
      },
      scope: 'Evaluación completa de la infraestructura corporativa: DMZ, red interna, Active Directory, estaciones de trabajo y acceso remoto VPN. Simulación de APT financiero.',
      startDate: '2026-10-01T00:00:00.000Z',
      endDate: '2026-11-15T00:00:00.000Z'
    }, { headers });
    const engId = engRes.data.engagement?._id || engRes.data._id;
    console.log('Engagement creado:', engId);

    // 3. Crear findings
    console.log('Creando 20 findings...');
    for (let i = 0; i < findings.length; i++) {
      const f = findings[i];
      const payload = {
        title: f.title,
        severity: f.severity,
        status: i < 15 ? 'validated' : 'in_review',
        recommendations: `Implementar controles para mitigar ${f.technique} (${f.title.substring(0, 40)}...)`,
        techniqueRef: { attackId: f.technique, name: f.technique },
        tacticRef: { attackId: f.tactic, name: f.tactic },
        redTeam: {
          procedure: f.procedure,
          tools: f.tools,
          commands: '',
          outcome: f.detected ? 'partial' : 'success'
        },
        blueTeam: {
          detected: f.detected,
          detectionMethod: f.detectionMethod,
          detectionGaps: f.detected ? '' : 'No se detectó la actividad. Revisar cobertura de logs y reglas de correlación.'
        }
      };

      await axios.post(`${API}/engagements/${engId}/findings`, payload, { headers });
      console.log(`  [${i + 1}/20] ${f.technique} - ${f.title.substring(0, 50)}...`);
    }

    console.log('\n¡Listo! Engagement "Demo Purple Team - Banco Nacional" creado con 20 findings.');
    console.log('Recarga la página de la Matriz ATT&CK y selecciona este engagement.');

  } catch (err) {
    console.error('Error:', err.response?.data || err.message);
  }
}

main();
