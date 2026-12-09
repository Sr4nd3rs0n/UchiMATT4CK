const mongoose = require('mongoose');

const importProfileSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  mapping: { type: Map, of: String, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, {
  timestamps: true
});

importProfileSchema.index({ createdBy: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('ImportProfile', importProfileSchema);
