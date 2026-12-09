const mongoose = require('mongoose');

const customFieldDefSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
    match: /^[a-z0-9_]+$/
  },
  label: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  fieldType: {
    type: String,
    enum: ['text', 'textarea', 'richtext', 'select', 'number', 'checkbox'],
    default: 'text'
  },
  templateTag: {
    type: String,
    trim: true,
    maxlength: 80,
    match: /^[a-z0-9_]*$/
  },
  tabKey: {
    type: String,
    default: '',
    trim: true,
    maxlength: 50
  },
  section: {
    type: String,
    enum: ['general', 'redteam', 'blueteam', 'custom'],
    default: 'custom'
  },
  order: {
    type: Number,
    default: 0
  },
  required: {
    type: Boolean,
    default: false
  },
  options: [{
    type: String,
    trim: true,
    maxlength: 200
  }],
  description: {
    type: String,
    default: '',
    trim: true,
    maxlength: 300
  }
}, { _id: false });

const tabSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    trim: true,
    maxlength: 50,
    match: /^[a-z0-9_]+$/  // Solo minúsculas, números y guiones bajos
  },
  label: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  icon: {
    type: String,
    default: 'tab',
    trim: true,
    maxlength: 50
  },
  type: {
    type: String,
    enum: ['findings', 'notes'],
    default: 'findings'
  },
  order: {
    type: Number,
    default: 0
  }
}, { _id: false });

const engagementTypeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
    unique: true
  },
  description: {
    type: String,
    default: '',
    maxlength: 1000
  },
  tabs: {
    type: [tabSchema],
    default: [],
    validate: {
      validator: function (tabs) {
        const keys = tabs.map(t => t.key);
        return keys.length === new Set(keys).size;
      },
      message: 'Las pestañas no pueden tener keys duplicadas'
    }
  },
  customFields: {
    type: [customFieldDefSchema],
    default: [],
    validate: {
      validator: function (fields) {
        const keys = fields.map(f => f.key);
        return keys.length === new Set(keys).size;
      },
      message: 'Los campos personalizados no pueden tener keys duplicadas'
    }
  },
  isDefault: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Solo un tipo puede ser default
engagementTypeSchema.pre('save', async function () {
  if (this.isDefault && this.isModified('isDefault')) {
    await mongoose.model('EngagementType').updateMany(
      { _id: { $ne: this._id }, isDefault: true },
      { isDefault: false }
    );
  }
});

engagementTypeSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

engagementTypeSchema.index({ isDefault: 1 });

module.exports = mongoose.model('EngagementType', engagementTypeSchema);