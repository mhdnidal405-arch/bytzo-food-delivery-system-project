import { useEffect, useMemo, useRef, useState } from 'react'
import { useBtz } from '../context/BtzContext'
import { uploadService } from '../services/uploadService'

const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024

export function validateImageSelection(file) {
  if (!file) return 'Please select an image file.'
  const type = String(file.type || '').toLowerCase()
  const name = String(file.name || '').toLowerCase()
  const extOk = /\.(jpg|jpeg|png|webp)$/.test(name)
  if (!ALLOWED_TYPES.includes(type) && !extOk) {
    return 'Only JPG, JPEG, PNG, and WEBP image files are allowed.'
  }
  if (file.size > MAX_BYTES) {
    return 'Image must be 5 MB or smaller.'
  }
  return ''
}

export default function FoodImageUpload({
  value = '',
  publicId = '',
  folder = 'foods',
  pendingFile = null,
  onFileSelect,
  onChange,
  onPublicIdChange,
  onUploaded,
  onUploadingChange,
  label = 'Food / Store Image',
  disabled = false,
}) {
  const { showToast } = useBtz()
  const [image, setImage] = useState(null)
  const [localUrl, setLocalUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  const deferredMode = typeof onFileSelect === 'function'
  const activeFile = deferredMode ? pendingFile : image

  const localObjectUrl = useMemo(() => {
    if (!activeFile) return ''
    return URL.createObjectURL(activeFile)
  }, [activeFile])

  useEffect(() => {
    return () => {
      if (localObjectUrl) URL.revokeObjectURL(localObjectUrl)
    }
  }, [localObjectUrl])

  const previewUrl = localObjectUrl || (onChange ? value : localUrl)

  useEffect(() => {
    if (onChange && !value && !activeFile) {
      setImage(null)
      setError('')
      if (inputRef.current) inputRef.current.value = ''
    }
  }, [onChange, value, activeFile])

  const uploadFile = async (fileToUpload) => {
    const targetFile = fileToUpload || activeFile
    const validationErr = validateImageSelection(targetFile)
    if (validationErr) {
      setError(validationErr)
      showToast(validationErr)
      return null
    }

    setError('')
    try {
      setLoading(true)
      onUploadingChange?.(true)
      const data = await uploadService.uploadImage(targetFile, folder)
      if (onChange) {
        onChange(data.imageUrl)
      } else {
        setLocalUrl(data.imageUrl)
      }
      onPublicIdChange?.(data.publicId || '')
      onUploaded?.(data)
      if (deferredMode) {
        onFileSelect(null)
      }
      showToast('Image uploaded to Cloudinary!')
      return data
    } catch (err) {
      const msg = err?.message || 'Upload failed'
      setError(msg)
      showToast(msg)
      return null
    } finally {
      setLoading(false)
      onUploadingChange?.(false)
    }
  }

  const handleClear = () => {
    setImage(null)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
    if (deferredMode) onFileSelect(null)
    if (onChange) onChange('')
    else setLocalUrl('')
    onPublicIdChange?.('')
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {label && (
        <span style={{ fontSize: 13, fontWeight: 600 }}>
          {label}{' '}
          <small style={{ fontWeight: 500, color: 'var(--muted)' }}>
            (JPG, JPEG, PNG, WEBP · max 5 MB)
          </small>
        </span>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          disabled={loading || disabled}
          onChange={(e) => {
            const file = e.target.files?.[0] || null
            if (!file) return
            const validationErr = validateImageSelection(file)
            if (validationErr) {
              setError(validationErr)
              showToast(validationErr)
              e.target.value = ''
              return
            }
            setError('')
            if (deferredMode) {
              onFileSelect(file)
            } else {
              setImage(file)
              uploadFile(file)
            }
          }}
          style={{ flex: '1 1 180px' }}
        />
        {!deferredMode && (
          <button
            type="button"
            className="btn sm"
            onClick={() => uploadFile()}
            disabled={loading || disabled || !image}
          >
            {loading ? 'Uploading...' : previewUrl ? 'Re-upload' : 'Upload Image'}
          </button>
        )}
        {previewUrl && (
          <button
            type="button"
            className="btn sm ghost"
            onClick={handleClear}
            disabled={loading || disabled}
          >
            Remove
          </button>
        )}
      </div>
      {error && (
        <small style={{ color: 'var(--bad, #dc2626)', fontWeight: 600 }} role="alert">
          {error}
        </small>
      )}
      {previewUrl && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: 8,
            borderRadius: 12,
            background: '#faf8ff',
            border: '1px solid rgba(106,44,216,0.16)',
          }}
        >
          <img
            src={previewUrl}
            alt="Preview"
            style={{
              width: 72,
              height: 56,
              objectFit: 'cover',
              borderRadius: 10,
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink)' }}>
              {activeFile ? activeFile.name : 'Cloudinary image ready'}
            </div>
            <small style={{ color: 'var(--muted)', display: 'block', wordBreak: 'break-all' }}>
              {activeFile
                ? `${(activeFile.size / 1024).toFixed(0)} KB · Will upload to bytzo/${folder} on save`
                : publicId
                ? `ID: ${publicId}`
                : previewUrl}
            </small>
          </div>
        </div>
      )}
    </div>
  )
}
