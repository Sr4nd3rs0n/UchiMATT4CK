#!/usr/bin/env node
// Seed: genera engagements realistas con findings, retests y resolución completa
// Uso: node backend/scripts/seed-engagements.js
//
// Requisitos: MongoDB corriendo, usuario admin existente
// El script busca el primer user admin para asignar como createdBy/team

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Engagement = require('../src/models/Engagement');
const Finding = require('../src/models/Finding');
const EngagementType = require('../src/models/EngagementType');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/uchimattack';

// ── Técnicas ATT&CK realistas ──────────────────────────────────
const TECHNIQUES = {
  initial_access: [
    { attackId: 'T1566.001', name: 'Phishing: Spearphishing Attachment', tactic: { attackId: 'TA0001', name: 'Initial Access' } },
    { attackId: 'T1078', name: 'Valid Accounts', tactic: { attackId: 'TA0001', name: 'Initial Access' } },
    { attackId: 'T1190', name: 'Exploit Public-Facing Application', tactic: { attackId: 'TA0001', name: 'Initial Access' } },
    { attackId: 'T1133', name: 'External Remote Services', tactic: { attackId: 'TA0001', name: 'Initial Access' } },
  ],
  execution: [
    { attackId: 'T1059.001', name: 'Command and Scripting Interpreter: PowerShell', tactic: { attackId: 'TA0002', name: 'Execution' } },
    { attackId: 'T1059.003', name: 'Command and Scripting Interpreter: Windows Command Shell', tactic: { attackId: 'TA0002', name: 'Execution' } },
    { attackId: 'T1204.002', name: 'User Execution: Malicious File', tactic: { attackId: 'TA0002', name: 'Execution' } },
    { attackId: 'T1047', name: 'Windows Management Instrumentation', tactic: { attackId: 'TA0002', name: 'Execution' } },
  ],
  persistence: [
    { attackId: 'T1053.005', name: 'Scheduled Task/Job: Scheduled Task', tactic: { attackId: 'TA0003', name: 'Persistence' } },
    { attackId: 'T1547.001', name: 'Boot or Logon Autostart Execution: Registry Run Keys', tactic: { attackId: 'TA0003', name: 'Persistence' } },
    { attackId: 'T1136.001', name: 'Create Account: Local Account', tactic: { attackId: 'TA0003', name: 'Persistence' } },
  ],
  priv_esc: [
    { attackId: 'T1548.002', name: 'Abuse Elevation Control Mechanism: Bypass UAC', tactic: { attackId: 'TA0004', name: 'Privilege Escalation' } },
    { attackId: 'T1068', name: 'Exploitation for Privilege Escalation', tactic: { attackId: 'TA0004', name: 'Privilege Escalation' } },
    { attackId: 'T1134.001', name: 'Access Token Manipulation: Token Impersonation', tactic: { attackId: 'TA0004', name: 'Privilege Escalation' } },
  ],
  defense_evasion: [
    { attackId: 'T1562.001', name: 'Impair Defenses: Disable or Modify Tools', tactic: { attackId: 'TA0005', name: 'Defense Evasion' } },
    { attackId: 'T1070.004', name: 'Indicator Removal: File Deletion', tactic: { attackId: 'TA0005', name: 'Defense Evasion' } },
    { attackId: 'T1027', name: 'Obfuscated Files or Information', tactic: { attackId: 'TA0005', name: 'Defense Evasion' } },
    { attackId: 'T1218.011', name: 'System Binary Proxy Execution: Rundll32', tactic: { attackId: 'TA0005', name: 'Defense Evasion' } },
  ],
  credential_access: [
    { attackId: 'T1003.001', name: 'OS Credential Dumping: LSASS Memory', tactic: { attackId: 'TA0006', name: 'Credential Access' } },
    { attackId: 'T1558.003', name: 'Steal or Forge Kerberos Tickets: Kerberoasting', tactic: { attackId: 'TA0006', name: 'Credential Access' } },
    { attackId: 'T1552.001', name: 'Unsecured Credentials: Credentials In Files', tactic: { attackId: 'TA0006', name: 'Credential Access' } },
  ],
  discovery: [
    { attackId: 'T1087.002', name: 'Account Discovery: Domain Account', tactic: { attackId: 'TA0007', name: 'Discovery' } },
    { attackId: 'T1069.002', name: 'Permission Groups Discovery: Domain Groups', tactic: { attackId: 'TA0007', name: 'Discovery' } },
    { attackId: 'T1018', name: 'Remote System Discovery', tactic: { attackId: 'TA0007', name: 'Discovery' } },
  ],
  lateral_movement: [
    { attackId: 'T1021.002', name: 'Remote Services: SMB/Windows Admin Shares', tactic: { attackId: 'TA0008', name: 'Lateral Movement' } },
    { attackId: 'T1021.001', name: 'Remote Services: Remote Desktop Protocol', tactic: { attackId: 'TA0008', name: 'Lateral Movement' } },
    { attackId: 'T1021.006', name: 'Remote Services: Windows Remote Management', tactic: { attackId: 'TA0008', name: 'Lateral Movement' } },
  ],
  collection: [
    { attackId: 'T1005', name: 'Data from Local System', tactic: { attackId: 'TA0009', name: 'Collection' } },
    { attackId: 'T1039', name: 'Data from Network Shared Drive', tactic: { attackId: 'TA0009', name: 'Collection' } },
  ],
  exfiltration: [
    { attackId: 'T1041', name: 'Exfiltration Over C2 Channel', tactic: { attackId: 'TA0010', name: 'Exfiltration' } },
    { attackId: 'T1567.002', name: 'Exfiltration Over Web Service: Exfiltration to Cloud Storage', tactic: { attackId: 'TA0010', name: 'Exfiltration' } },
  ],
  impact: [
    { attackId: 'T1486', name: 'Data Encrypted for Impact', tactic: { attackId: 'TA0040', name: 'Impact' } },
    { attackId: 'T1490', name: 'Inhibit System Recovery', tactic: { attackId: 'TA0040', name: 'Impact' } },
  ],
  // Web-specific
  web: [
    { attackId: 'T1190', name: 'Exploit Public-Facing Application', tactic: { attackId: 'TA0001', name: 'Initial Access' } },
  ],
};

function pick(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

const SEVERITIES = ['critical', 'high', 'high', 'medium', 'medium', 'medium', 'low', 'low'];
const TOOLS_RED = ['Cobalt Strike', 'Sliver', 'Havoc C2', 'Mimikatz', 'BloodHound', 'Rubeus', 'Certify', 'SharpHound', 'Impacket', 'CrackMapExec', 'Responder', 'Nmap', 'Burp Suite', 'SQLMap', 'Nuclei', 'Kerbrute', 'PetitPotam', 'Certipy', 'Evil-WinRM', 'Chisel'];
const DETECT_METHODS = [
  'Alerta EDR CrowdStrike — detección de inyección en LSASS',
  'Regla Sigma: proc_creation_win_powershell_encoded_cmd',
  'Correlación SIEM Splunk — login anómalo fuera de horario',
  'Alerta WAF ModSecurity — SQLi pattern match',
  'Regla YARA en sandbox — macro maliciosa Office',
  'Alerta Defender for Endpoint — lateral movement vía SMB',
  'Honey token activado en AD — cuenta señuelo comprometida',
  'Alerta Azure Sentinel — Kerberoasting detectado',
  'NSM Suricata — tráfico C2 sobre DNS (ET rules)',
  'Alerta Elastic Security — scheduled task sospechosa',
  'Regla Sigma: win_susp_rundll32_no_dll',
  'DLP Symantec — exfiltración de datos sensibles detectada',
  'Alerta Velociraptor — credential dumping via comsvcs.dll',
  'SOC tier 1 — escalada manual tras triaje de alerta phishing',
];
const TIMES_DETECT = ['00:00:45', '00:02:12', '00:05:30', '00:08:15', '00:12:00', '00:18:33', '00:25:00', '00:45:00', '01:15:00', 'No detectado'];
const TIMES_RESPOND = ['00:03:00', '00:08:00', '00:15:00', '00:30:00', '01:00:00', '02:00:00', 'N/A'];

// ── Definiciones de engagements ────────────────────────────────
const ENGAGEMENTS = [
  {
    name: 'PT-2026-001 — Simulación de Ransomware en Acme Corp',
    client: { name: 'Acme Corp', contactName: 'María García', contactEmail: 'mgarcia@acme.local' },
    scope: 'Active Directory (2 DCs, 150 endpoints Windows 11), segmento DMZ (3 servidores web), VPN Fortinet, correo Exchange Online. Simulación completa de cadena de ataque ransomware desde phishing hasta cifrado.',
    type: 'Purple Team — Ransomware Simulation',
    startDate: '2026-09-01', endDate: '2026-09-15',
    tactics: ['initial_access', 'execution', 'persistence', 'priv_esc', 'defense_evasion', 'credential_access', 'lateral_movement', 'collection', 'exfiltration', 'impact'],
    findingCount: 14,
  },
  {
    name: 'PT-2026-002 — Evaluación AD & Kerberos — Globex Industries',
    client: { name: 'Globex Industries', contactName: 'Carlos Ruiz', contactEmail: 'cruiz@globex.local' },
    scope: 'Forest AD multi-dominio (3 dominios, 5 DCs), PKI interna (ADCS), LAPS, GPOs. Foco en ataques Kerberos, delegación, ADCS ESC1-ESC8, y persistencia en AD.',
    type: 'Purple Team — Active Directory Assessment',
    startDate: '2026-10-01', endDate: '2026-10-12',
    tactics: ['initial_access', 'execution', 'credential_access', 'discovery', 'lateral_movement', 'persistence', 'priv_esc', 'defense_evasion'],
    findingCount: 12,
  },
  {
    name: 'PT-2026-003 — Web App Pentest — Portal Empleados Initech',
    client: { name: 'Initech', contactName: 'Ana López', contactEmail: 'alopez@initech.com' },
    scope: 'Portal de empleados (React + Node.js API), SSO con Azure AD, API REST v2, base de datos PostgreSQL. Revisión OWASP Top 10 + lógica de negocio + autenticación/autorización.',
    type: 'Web Application Pentest',
    startDate: '2026-11-04', endDate: '2026-11-15',
    tactics: ['web', 'execution', 'credential_access', 'collection', 'exfiltration', 'defense_evasion'],
    findingCount: 11,
  },
  {
    name: 'PT-2026-004 — Red Team Full Scope — Umbrella Corp',
    client: { name: 'Umbrella Corp', contactName: 'David Chen', contactEmail: 'dchen@umbrella.local' },
    scope: 'Red Team completo: OSINT, phishing dirigido, intrusión perimetral, movimiento lateral hasta Domain Admin y exfiltración de datos clasificados. Infraestructura: 500+ endpoints, 12 servidores, AWS + on-prem híbrido.',
    type: 'Red Team Full Scope',
    startDate: '2026-11-18', endDate: '2026-12-06',
    tactics: ['initial_access', 'execution', 'persistence', 'priv_esc', 'defense_evasion', 'credential_access', 'discovery', 'lateral_movement', 'collection', 'exfiltration'],
    findingCount: 15,
  },
];

// Títulos descriptivos por táctica
const FINDING_TITLES = {
  initial_access: [
    'Spearphishing con macro XLM — ejecución de stager Cobalt Strike',
    'Acceso VPN con credenciales comprometidas del leak de 2025',
    'Explotación de CVE-2026-21412 en Exchange OWA expuesto',
    'Login SSO con cuenta de servicio sin MFA',
  ],
  execution: [
    'Ejecución de payload PowerShell ofuscado con Invoke-Obfuscation',
    'Ejecución remota via WMI desde workstation comprometida',
    'Macro VBA con descarga de stager desde CDN legítimo',
    'Ejecución de shellcode via callback en DLL sideloading',
  ],
  persistence: [
    'Scheduled Task para beacon persistence cada 4h',
    'Registry Run Key con payload encoded en Base64',
    'Creación de cuenta local oculta ($ suffix) para persistencia',
  ],
  priv_esc: [
    'Bypass UAC via fodhelper.exe — elevación a High Integrity',
    'Explotación de servicio vulnerable con permisos misconfigured',
    'Token impersonation via potato attack (GodPotato)',
  ],
  defense_evasion: [
    'Desactivación de Windows Defender via PowerShell Set-MpPreference',
    'Borrado selectivo de logs Security/PowerShell del Event Log',
    'Payload ofuscado con Donut + sleep obfuscation (Ekko)',
    'Ejecución proxied via rundll32 para bypass de application whitelisting',
  ],
  credential_access: [
    'Dump de LSASS via comsvcs.dll MiniDump — extracción de NTLMs',
    'Kerberoasting de cuentas de servicio con SPN — cracking offline',
    'Extracción de credenciales en archivos de configuración (web.config)',
  ],
  discovery: [
    'Enumeración AD con BloodHound/SharpHound — path to DA identificado',
    'Enumeración de grupos privilegiados y GPOs con PowerView',
    'Descubrimiento de sistemas internos via DNS zone transfer',
  ],
  lateral_movement: [
    'Pass-the-Hash via CrackMapExec a servidores del segmento interno',
    'RDP lateral con credenciales robadas a workstation de administrador',
    'WinRM lateral con ticket Kerberos forjado (Silver Ticket)',
  ],
  collection: [
    'Recopilación de documentos sensibles de shares de red departamentales',
    'Extracción de base de datos de clientes desde servidor SQL interno',
  ],
  exfiltration: [
    'Exfiltración de 2GB de datos via C2 HTTPS (Cobalt Strike)',
    'Exfiltración a bucket S3 controlado via AWS CLI legítimo',
  ],
  impact: [
    'Simulación de cifrado ransomware en carpetas compartidas (dry-run)',
    'Eliminación de shadow copies y puntos de restauración',
  ],
  web: [
    'SQL Injection en endpoint /api/v2/users — extracción de tabla users',
    'IDOR en /api/documents/{id} — acceso a documentos de otros usuarios',
    'Stored XSS en campo de comentarios — session hijacking',
    'SSRF via parámetro url en /api/preview — acceso a metadata EC2',
    'JWT signature bypass — alg confusion RS256→HS256',
    'Mass assignment en endpoint de registro — escalada a rol admin',
    'Broken access control en /api/admin/export — descarga sin auth',
    'Path traversal en /api/files/download — lectura de /etc/passwd',
    'Open redirect en /auth/callback — phishing credible',
    'Rate limiting ausente en /api/auth/login — brute force viable',
    'Deserialization insegura en parámetro de sesión — RCE',
  ],
};

function buildFinding(tech, titlePool, engagementId, session, userId, isRetest) {
  const title = titlePool.shift() || `${tech.name} — procedimiento adversario documentado`;
  const severity = SEVERITIES[rand(0, SEVERITIES.length - 1)];
  const tools = pick(TOOLS_RED, rand(1, 3));

  let redOutcome, blueStatus, blueMethod, timeDetect, timeRespond, gaps;

  if (session === 'initial') {
    // Initial: mix of outcomes — most succeed, some partial, few blocked
    const roll = Math.random();
    if (roll < 0.6) {
      redOutcome = 'success';
      blueStatus = pick(['none', 'telemetry', 'alerted'], 1)[0];
      gaps = `No hay detección efectiva para ${tech.name}. Falta regla de correlación en SIEM.`;
    } else if (roll < 0.85) {
      redOutcome = 'partial';
      blueStatus = pick(['alerted', 'detected'], 1)[0];
      gaps = `Detección parcial: se generó alerta pero no se bloqueó la acción.`;
    } else {
      redOutcome = 'blocked';
      blueStatus = 'blocked';
      gaps = '';
    }
  } else if (session === 'retest_1') {
    // Retest 1: ~60% blocked, 30% detected, 10% partial
    const roll = Math.random();
    if (roll < 0.6) {
      redOutcome = 'blocked';
      blueStatus = 'blocked';
      gaps = '';
    } else if (roll < 0.9) {
      redOutcome = 'partial';
      blueStatus = 'detected';
      gaps = `Mejora en detección pero sin bloqueo automático. Requiere tuning de regla.`;
    } else {
      redOutcome = 'success';
      blueStatus = 'alerted';
      gaps = `Regla implementada pero bypass posible con variante de la técnica.`;
    }
  } else {
    // Retest final: todo bloqueado o detectado
    redOutcome = 'blocked';
    blueStatus = 'blocked';
    gaps = '';
  }

  blueMethod = blueStatus !== 'none' ? DETECT_METHODS[rand(0, DETECT_METHODS.length - 1)] : '';
  timeDetect = blueStatus === 'none' ? 'No detectado' : TIMES_DETECT[rand(0, TIMES_DETECT.length - 2)];
  timeRespond = blueStatus === 'blocked' || blueStatus === 'detected' ? TIMES_RESPOND[rand(0, TIMES_RESPOND.length - 2)] : 'N/A';

  return {
    engagementId,
    tabKey: 'killchain',
    session,
    title,
    severity,
    status: 'validated',
    techniqueRef: { attackId: tech.attackId, name: tech.name },
    tacticRef: tech.tactic,
    redTeam: {
      procedure: `<p>Se ejecutó ${tech.name} utilizando ${tools.join(', ')}. ${title}.</p>`,
      tools,
      commands: `# ${tech.attackId} — ${tech.name}\n# Herramientas: ${tools.join(', ')}\n# [Comandos redactados por seguridad]`,
      evidence: [],
      outcome: redOutcome,
    },
    blueTeam: {
      detectionStatus: blueStatus,
      detectionMethod: blueMethod,
      timeToDetect: timeDetect,
      timeToRespond: timeRespond,
      logsCollected: blueStatus !== 'none' ? 'true' : 'false',
      detectionGaps: gaps,
      evidence: [],
    },
    recommendations: redOutcome !== 'blocked'
      ? `<p>Implementar detección específica para ${tech.name}. Crear regla Sigma/YARA y tuning en SIEM. Validar con retest.</p>`
      : `<p>Control validado. Mantener monitorización activa.</p>`,
    carryOver: false,
    createdBy: userId,
  };
}

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log('Conectado a MongoDB');

  const admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    console.error('No se encontró usuario admin. Registra uno primero.');
    process.exit(1);
  }
  console.log(`Usando admin: ${admin.username} (${admin._id})`);

  // Crear EngagementTypes si no existen
  const typeNames = [...new Set(ENGAGEMENTS.map(e => e.type))];
  const typeMap = {};
  for (const name of typeNames) {
    let et = await EngagementType.findOne({ name });
    if (!et) {
      et = await EngagementType.create({
        name,
        description: `Tipo de engagement: ${name}`,
        tabs: [
          { key: 'killchain', label: 'Kill Chain', icon: 'security', type: 'findings', order: 0 },
          { key: 'notes', label: 'Notas', icon: 'notes', type: 'notes', order: 1 },
        ],
        createdBy: admin._id,
      });
      console.log(`  Tipo creado: ${name}`);
    }
    typeMap[name] = et._id;
  }

  for (const engDef of ENGAGEMENTS) {
    console.log(`\n━━━ ${engDef.name} ━━━`);

    // Seleccionar técnicas según tácticas definidas
    let allTechs = [];
    const titlePool = {};
    for (const tacticKey of engDef.tactics) {
      const available = TECHNIQUES[tacticKey] || [];
      const selected = pick(available, rand(1, Math.min(2, available.length)));
      allTechs.push(...selected);
      titlePool[tacticKey] = [...(FINDING_TITLES[tacticKey] || [])].sort(() => Math.random() - 0.5);
    }
    // Ajustar al count deseado
    allTechs = pick(allTechs, engDef.findingCount);

    // Crear engagement
    const engagement = await Engagement.create({
      name: engDef.name,
      client: engDef.client,
      scope: engDef.scope,
      startDate: new Date(engDef.startDate),
      endDate: new Date(engDef.endDate),
      status: 'completed',
      engagementType: typeMap[engDef.type],
      team: [
        { userId: admin._id, role: 'lead' },
      ],
      tabSessions: {
        killchain: [
          { key: 'initial', label: 'Initial Execution', order: 0 },
          { key: 'retest_1', label: 'Retest 1', order: 1 },
          { key: 'retest_2', label: 'Retest 2 (Final)', order: 2 },
        ],
      },
      createdBy: admin._id,
    });
    console.log(`  Engagement creado: ${engagement._id}`);

    // ── Sesión Initial ──
    const initialFindings = [];
    for (const tech of allTechs) {
      const tacticKey = Object.keys(TECHNIQUES).find(k => TECHNIQUES[k].some(t => t.attackId === tech.attackId)) || 'execution';
      const pool = titlePool[tacticKey] || [];
      const f = buildFinding(tech, pool, engagement._id, 'initial', admin._id, false);
      const saved = await Finding.create(f);
      initialFindings.push(saved);
    }
    engagement.findings.push(...initialFindings.map(f => f._id));
    console.log(`  Initial: ${initialFindings.length} findings`);

    const initialBlocked = initialFindings.filter(f => f.redTeam.outcome === 'blocked').length;
    const initialNotBlocked = initialFindings.filter(f => f.redTeam.outcome !== 'blocked');
    console.log(`    → ${initialBlocked} blocked, ${initialNotBlocked.length} pendientes de remediación`);

    // ── Retest 1: carry-over de los no bloqueados ──
    const retest1Findings = [];
    for (const orig of initialNotBlocked) {
      const tacticKey = Object.keys(TECHNIQUES).find(k => TECHNIQUES[k].some(t => t.attackId === orig.techniqueRef.attackId)) || 'execution';
      const pool = [];
      const f = buildFinding(
        { attackId: orig.techniqueRef.attackId, name: orig.techniqueRef.name, tactic: orig.tacticRef },
        pool, engagement._id, 'retest_1', admin._id, true
      );
      f.title = `[Retest] ${orig.title}`;
      f.carryOverFrom = orig._id;
      const saved = await Finding.create(f);
      retest1Findings.push(saved);
    }
    engagement.findings.push(...retest1Findings.map(f => f._id));
    console.log(`  Retest 1: ${retest1Findings.length} findings (carry-over)`);

    const retest1Blocked = retest1Findings.filter(f => f.redTeam.outcome === 'blocked').length;
    const retest1NotBlocked = retest1Findings.filter(f => f.redTeam.outcome !== 'blocked');
    console.log(`    → ${retest1Blocked} blocked, ${retest1NotBlocked.length} aún pendientes`);

    // ── Retest 2 (final): todo bloqueado ──
    const retest2Findings = [];
    for (const orig of retest1NotBlocked) {
      const f = buildFinding(
        { attackId: orig.techniqueRef.attackId, name: orig.techniqueRef.name, tactic: orig.tacticRef },
        [], engagement._id, 'retest_2', admin._id, true
      );
      f.title = `[Retest Final] ${orig.title.replace('[Retest] ', '')}`;
      f.carryOverFrom = orig._id;
      // Force blocked
      f.redTeam.outcome = 'blocked';
      f.blueTeam.detectionStatus = 'blocked';
      f.blueTeam.detectionMethod = DETECT_METHODS[rand(0, DETECT_METHODS.length - 1)];
      f.blueTeam.timeToDetect = TIMES_DETECT[rand(0, 3)];
      f.blueTeam.timeToRespond = TIMES_RESPOND[rand(0, 2)];
      f.blueTeam.detectionGaps = '';
      f.recommendations = '<p>Control validado. Detección y bloqueo confirmados en retest final.</p>';
      const saved = await Finding.create(f);
      retest2Findings.push(saved);
    }
    engagement.findings.push(...retest2Findings.map(f => f._id));
    await engagement.save();
    console.log(`  Retest 2 (final): ${retest2Findings.length} findings — TODO BLOQUEADO ✓`);

    const totalFindings = initialFindings.length + retest1Findings.length + retest2Findings.length;
    console.log(`  Total findings: ${totalFindings}`);
  }

  console.log('\n✓ Seed completado');
  await mongoose.connection.close();
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
