import { h } from 'vue'
import Image from '@tiptap/extension-image'
import { VueNodeViewRenderer } from '@tiptap/vue-3'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import ImageNodeView from './ImageNodeView.vue'

// Workaround: Tiptap v3's VueNodeViewRenderer wraps the component with
// defineComponent({ extends: { ...component }, template: component.template, ... })
// Vue 3.5 does NOT inherit render functions from extends, so the template-compiled
// render function is lost. Fix: wrap in a component whose setup() returns a render
// function (Vue always uses a render function returned from setup).
const ImageNodeViewCompat = {
  name: 'ImageNodeViewCompat',
  setup(props) {
    return () => h(ImageNodeView, props)
  }
}

export const CustomImage = Image.extend({
  name: 'customImage',
  group: 'block',
  draggable: true,
  atom: true,

  addOptions() {
    return {
      ...this.parent?.(),
      uploadImage: null,
      allowBase64: true
    }
  },

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (el) => el.getAttribute('src'),
        renderHTML: (attrs) => ({ src: attrs.src })
      },
      alt: {
        default: '',
        parseHTML: (el) => el.getAttribute('alt') || '',
        renderHTML: (attrs) => (attrs.alt ? { alt: attrs.alt } : {})
      },
      width: {
        default: 'large',
        parseHTML: (el) => {
          const cls = el.getAttribute('class') || ''
          if (cls.includes('img-small')) return 'small'
          if (cls.includes('img-medium')) return 'medium'
          return 'large'
        },
        renderHTML: (attrs) => ({
          class: `img-${attrs.width || 'large'}`
        })
      }
    }
  },

  parseHTML() {
    return [{ tag: 'img[src]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['img', HTMLAttributes]
  },

  addNodeView() {
    return VueNodeViewRenderer(ImageNodeViewCompat)
  },

  addCommands() {
    return {
      setImage:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs
          })
        }
    }
  },

  addProseMirrorPlugins() {
    const uploadImage = this.options.uploadImage
    const editorRef = this.editor

    return [
      new Plugin({
        key: new PluginKey('customImagePaste'),
        props: {
          handlePaste(view, event) {
            if (!uploadImage) return false
            const items = Array.from(event.clipboardData?.items || [])
            const imageItem = items.find((item) =>
              item.type.startsWith('image/')
            )
            if (!imageItem) return false
            event.preventDefault()
            const file = imageItem.getAsFile()
            if (file) handleImageUpload(editorRef, file, uploadImage)
            return true
          },
          handleDrop(view, event) {
            if (!uploadImage) return false
            const files = Array.from(event.dataTransfer?.files || [])
            const imageFile = files.find((f) => f.type.startsWith('image/'))
            if (!imageFile) return false
            event.preventDefault()
            const coords = view.posAtCoords({
              left: event.clientX,
              top: event.clientY
            })
            handleImageUpload(
              editorRef,
              imageFile,
              uploadImage,
              coords?.pos
            )
            return true
          }
        }
      })
    ]
  }
})

function handleImageUpload(editor, file, uploadFn, pos) {
  const reader = new FileReader()
  reader.onload = async () => {
    try {
      const result = await uploadFn(reader.result, file.name)
      const attrs = { src: result._id, alt: '', width: 'large' }
      if (pos !== undefined) {
        editor
          .chain()
          .focus()
          .insertContentAt(pos, { type: 'customImage', attrs })
          .run()
      } else {
        editor.chain().focus().setImage(attrs).run()
      }
    } catch (err) {
      console.error('Error uploading image:', err)
    }
  }
  reader.readAsDataURL(file)
}
