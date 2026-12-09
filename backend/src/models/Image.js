const mongoose = require('mongoose');

const imageSchema = new mongoose.Schema({
  value: {
    type: String,
    required: true,
    unique: true
  },
  engagementId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Engagement'
  },
  name: {
    type: String,
    trim: true,
    default: ''
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Image', imageSchema);
