// Archivo indice de modelos
// Permite importar todos los modelos desde un solo lugar:
//   const { User, Finding, Engagement } = require('./models');
// En vez de importar cada uno por separado:
//   const User = require('./models/User');
//   const Finding = require('./models/Finding');
//   ...

const Tactic = require('./Tactic');
const Technique = require('./Technique');
const User = require('./User');
const Engagement = require('./Engagement');
const Finding = require('./Finding');
const Template = require('./Template');
const AuditLog = require('./AuditLog');
const EngagementType = require('./EngagementType');
const Image = require('./Image');
const ImportProfile = require('./ImportProfile');

module.exports = {
  Tactic,
  Technique,
  User,
  Engagement,
  Finding,
  Template,
  AuditLog,
  EngagementType,
  Image,
  ImportProfile
};