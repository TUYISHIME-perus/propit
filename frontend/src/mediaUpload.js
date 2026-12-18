export const MAX_VIDEO_SIZE = 2 * 1024 * 1024 * 1024

export const uploadVideoFile = async (file, token) => {
  if (!file) throw new Error('Choose a video first.')
  if (!['video/mp4', 'video/webm'].includes(file.type)) throw new Error('Choose an MP4 or WebM video.')
  if (file.size > MAX_VIDEO_SIZE) throw new Error('Video must be 2 GB or smaller.')
  const response = await fetch('/api/uploads/video', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type,
      'X-File-Name': file.name,
    },
    body: file,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Video upload failed. Please try again.')
  return result
}