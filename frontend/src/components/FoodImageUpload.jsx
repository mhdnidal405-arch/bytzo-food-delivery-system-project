import { useEffect, useRef, useState } from 'react'
import { useBtz } from '../context/BtzContext'
import { uploadService } from '../services/uploadService'

export default function FoodImageUpload({
  value = '',
  onChange,
  onUploaded,
  onUploadingChange,
  label = 'Food / Store Image',
}) {
  const { showToast } = useBtz()
  const [image, setImage] = useState(null)
  const [localUrl, setLocalUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  const previewUrl = onChange ? value : localUrl

  useEffect(() => {
    if (onChange && !value) {
      setImage(null)
      setError('')
      if (inputRef.current) inputRef.current.value = ''
    }
  }, [onChange, value])

  const uploadFile = async (fileToUpload) => {
    const targetFile = fileToUpload || image
    if (!targetFile) {
      setError('Please select an image')
      showToast('Please select an image')
      return
    }

    setError('')
    try {
      setLoading(true)
      onUploadingChange?.(true)
      const data = await uploadService.uploadImage(targetFile)
      if (onChange) {
        onChange(data.imageUrl)
      } else {
        setLocalUrl(data.imageUrl)
      }
      onUploaded?.(data)
      showToast('Image uploaded to Cloudinary!')
    } catch (err) {
      const msg = err?.message || 'Upload failed'
      setError(msg)
      showToast(msg)
    } finally {
      setLoading(false)
      onUploadingChange?.(false)
    }
  }

  const handleClear = () => {
    setImage(null)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
    if (onChange) onChange('')
    else setLocalUrl('')
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {label && <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          disabled={loading}
          onChange={(e) => {
            const file = e.target.files?.[0] || null
            setImage(file)
            setError('')
            if (file) {
              uploadFile(file)
            }
          }}
          style={{ flex: '1 1 180px' }}
        />
        <button
          type="button"
          className="btn sm"
          onClick={() => uploadFile()}
          disabled={loading || !image}
        >
          {loading ? 'Uploading...' : previewUrl ? 'Re-upload' : 'Upload Image'}
        </button>
        {previewUrl && (
          <button
            type="button"
            className="btn sm ghost"
            onClick={handleClear}
            disabled={loading}
          >
            Remove
          </button>
        )}
      </div>
      {error && (
        <small style={{ color: 'var(--bad, #dc2626)' }} role="alert">
          {error}
        </small>
      )}
      {previewUrl && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src={previewUrl}
            alt="Uploaded food"
            style={{
              width: 80,
              height: 60,
              objectFit: 'cover',
              borderRadius: 10,
              border: '1px solid rgba(106,44,216,0.18)',
            }}
          />
          <small style={{ wordBreak: 'break-all', opacity: 0.8 }}>{previewUrl}</small>
        </div>
      )}
    </div>
  )
}
