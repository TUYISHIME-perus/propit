import { useEffect, useState } from 'react'
import { MAX_VIDEO_SIZE, uploadVideoFile } from './mediaUpload'

const money = (amount, currency = 'USD') => {
  const value = Number(amount || 0)
  return currency === 'RWF'
    ? `${Math.round(value).toLocaleString()} RWF`
    : `$${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(2)}`
}

const api = async (path, options = {}, token) => {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.')
  return result
}

const readFile = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(new Error('The file could not be read. Please try another one.'))
  reader.readAsDataURL(file)
})

const readTeamPhoto = (file) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Choose a JPG, PNG, or WebP photo.'))
  }
  if (file.size > 3 * 1024 * 1024) {
    return Promise.reject(new Error('Team photos must be 3 MB or smaller.'))
  }
  return readFile(file)
}

const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('') || '?'

export function ManagerPage({ token, t }) {
  const [store, setStore] = useState(null)
  const [users, setUsers] = useState([])
  const [tab, setTab] = useState('stock')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [deletingVideo, setDeletingVideo] = useState('')
  const [busyUser, setBusyUser] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [imageViewer, setImageViewer] = useState(null)

  const load = async () => {
    setError('')
    try {
      const [data, result] = await Promise.all([api('/data', {}, token), api('/users', {}, token)])
      setStore(data)
      setUsers(result.users || [])
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (token) load() }, [token])

  const products = store?.products || []
  const videos = store?.videos || []
  const team = store?.team || []
  const filteredUsers = users.filter((account) => {
    const haystack = `${account.email} ${account.displayName || ''} ${account.phone || ''}`.toLowerCase()
    return !userSearch.trim() || haystack.includes(userSearch.trim().toLowerCase())
  })
  const inStock = products.filter((product) => product.inStock).length

  const updateProduct = (id, patch) => setStore((current) => ({
    ...current,
    products: (current.products || []).map((product) => product.id === id ? { ...product, ...patch } : product),
  }))

  const saveProducts = async () => {
    if (!store) return
    setSaving(true)
    setError('')
    try {
      const updated = await api('/data', { method: 'PUT', body: JSON.stringify(store) }, token)
      setStore(updated)
      setNotice('Stock changes saved and visible to customers.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  const addProduct = () => setStore((current) => ({
    ...current,
    products: [
      ...(current.products || []),
      {
        id: Date.now(),
        name: 'New product',
        description: '',
        price: 0,
        currency: current.defaultCurrency || 'USD',
        image: null,
        inStock: true,
        category: 'General',
      },
    ],
  }))

  const removeProduct = (product) => {
    if (!window.confirm(`Remove "${product.name}" from the shop?`)) return
    setStore((current) => ({ ...current, products: (current.products || []).filter((item) => item.id !== product.id) }))
  }

  const updateTeamMember = (id, patch) => setStore((current) => ({
    ...current,
    team: (current.team || []).map((member) => member.id === id ? { ...member, ...patch } : member),
  }))

  const addTeamMember = () => setStore((current) => ({
    ...current,
    team: [
      ...(current.team || []),
      { id: Date.now(), name: 'New team member', role: '', bio: '', photo: null, visible: true },
    ],
  }))

  const removeTeamMember = (id) => {
    if (!window.confirm('Remove this team member?')) return
    setStore((current) => ({ ...current, team: (current.team || []).filter((member) => member.id !== id) }))
  }

  const saveTeam = async () => {
    if (!store) return
    setSaving(true)
    setError('')
    try {
      const updated = await api('/data', { method: 'PUT', body: JSON.stringify(store) }, token)
      setStore(updated)
      setNotice('Team updates saved and are visible to customers.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  const toggleUser = async (account) => {
    setBusyUser(account.email)
    setError('')
    try {
      const result = await api(`/users/${encodeURIComponent(account.email)}`, {
        method: 'PATCH',
        body: JSON.stringify({ disabled: !account.disabled }),
      }, token)
      setUsers((current) => current.map((item) => item.email === account.email ? result.user : item))
      setNotice(account.disabled ? `User ${account.email} was enabled.` : `User ${account.email} was disabled and signed out.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusyUser('')
    }
  }

  const deleteUser = async (account) => {
    if (!window.confirm(`Delete user ${account.email}? Their orders, messages and uploads will be permanently removed.`)) return
    setBusyUser(account.email)
    setError('')
    try {
      await api(`/users/${encodeURIComponent(account.email)}`, { method: 'DELETE' }, token)
      setUsers((current) => current.filter((item) => item.email !== account.email))
      setNotice(`User ${account.email} was deleted.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusyUser('')
    }
  }

  const uploadVideo = async (file) => {
    if (!file) return
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      setError('Choose an MP4 or WebM video.')
      return
    }
    if (file.size > MAX_VIDEO_SIZE) {
      setError(`Video must be ${Math.round(MAX_VIDEO_SIZE / (3072 * 3072 * 3072))} GB or smaller.`)
      return
    }
    setUploadingVideo(true)
    setError('')
    try {
      const result = await uploadVideoFile(file, token)
      const next = result.videos && result.videos.length ? result.videos : [result.upload?.url, ...videos].filter(Boolean)
      setStore((current) => ({ ...current, videos: next.slice(-6) }))
      setNotice('Video uploaded. It is visible to every customer and shown on the home page.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUploadingVideo(false)
    }
  }

  const removeVideo = async (index) => {
    if (!window.confirm('Remove this video from the home page?')) return
    setDeletingVideo(String(index))
    setError('')
    try {
      const next = videos.filter((item, itemIndex) => itemIndex !== index)
      const result = await api('/data/videos', { method: 'PUT', body: JSON.stringify({ videos: next }) }, token)
      setStore((current) => ({ ...current, videos: result.videos || next }))
      setNotice('Video removed from the home page.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setDeletingVideo('')
    }
  }

  if (loading) return <main className="page-content"><div className="empty-state"><h2>Loading manager…</h2><p>Loading stock, users and videos.</p></div></main>

  return (
    <main className="page-content manager-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">{t('MANAGER PANEL')}</span>
          <h1>{t('Manager')}</h1>
          <p className="dashboard-email">{t('Manage stock, customer accounts and home videos in one place.')}</p>
        </div>
        <div className="panel-actions">
          <button className="button button-outline" type="button" onClick={load}>{t('Refresh')}</button>
          <button className="button button-outline" type="button" onClick={() => setTab('users')}>{t('Users')}</button>
          <button className="button button-outline" type="button" onClick={() => setTab('team')}>{t('Team')} <span>{team.length}</span></button>
          <button className="button button-outline" type="button" onClick={() => setTab('videos')}>{t('Videos')}</button>
        </div>
      </div>

      {error && <div className="error-banner" role="alert"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
      {notice && <div className="success-banner" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}

      <div className="manager-tabs" role="tablist" aria-label={t('Manager sections')}>
        <button type="button" role="tab" aria-selected={tab === 'stock'} className={tab === 'stock' ? 'selected' : ''} onClick={() => setTab('stock')}>{t('Stock')} <span>{products.length} ({inStock} {t('in stock')})</span></button>
        <button type="button" role="tab" aria-selected={tab === 'users'} className={tab === 'users' ? 'selected' : ''} onClick={() => setTab('users')}>{t('Users')} <span>{users.length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'team'} className={tab === 'team' ? 'selected' : ''} onClick={() => setTab('team')}>{t('Team')} <span>{team.length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'videos'} className={tab === 'videos' ? 'selected' : ''} onClick={() => setTab('videos')}>{t('Videos')} <span>{videos.length}</span></button>
      </div>

      {tab === 'stock' && (
        <section className="admin-panel manager-stock">
          <div className="admin-panel-heading">
            <div><h2>{t('Stock')}</h2><p>{t('Edit prices, choose USD or RWF, and switch products in or out of stock. Changes are saved with one click.')}</p></div>
            <span className="panel-actions">
              <button className="button button-outline" type="button" onClick={addProduct}>{t('Add product')}</button>
              <button className="button button-yellow" type="button" onClick={saveProducts} disabled={saving}>{saving ? t('Saving…') : t('Save stock')}</button>
            </span>
          </div>
          <div className="admin-products">
            {products.map((product) => (
              <div className="admin-product manager-product" key={product.id}>
                <div className="admin-product-image">
                  {product.image
                    ? <img src={product.image} alt={`${product.name} preview`} onClick={() => setImageViewer(product.image)} style={{cursor: 'zoom-in'}} />
                    : <span className="photo-placeholder" aria-hidden="true">▣</span>}
                  <small className={product.inStock ? 'stock' : 'stock unavailable'}>{product.inStock ? t('In stock') : t('Out of stock')}</small>
                </div>
                <label className="field-label">{t('Product name')}<input value={product.name} onChange={(event) => updateProduct(product.id, { name: event.target.value })} /></label>
                <div className="manager-price-row">
                  <label className="field-label">{t('Price')}<input type="number" min="0" step="1" value={product.price} onBlur={(event) => updateProduct(product.id, { price: Number(event.target.value) })} style={{width: '120px'}} /></label>
                  <label className="field-label">{t('Currency')}
                    <select value={product.currency || store?.defaultCurrency || 'USD'} onChange={(event) => updateProduct(product.id, { currency: event.target.value })}>
                      <option value="USD">USD — Dollar</option>
                      <option value="RWF">RWF — Rwandan Franc</option>
                    </select>
                  </label>
                  <label className="field-label">{t('Color')}
                    <span className="color-picker-row">
                      <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(product.color || '') ? product.color : '#ffffff'} onChange={(event) => updateProduct(product.id, { color: event.target.value })} aria-label={`${t('Color')} for ${product.name}`} />
                      <input maxLength={7} value={product.color || ''} placeholder="#RRGGBB" aria-label={`${t('Color')} hex for ${product.name}`} onChange={(event) => updateProduct(product.id, { color: event.target.value })} />
                    </span>
                  </label>
                </div>
                <label className="field-label">{t('Category')}<input value={product.category} onChange={(event) => updateProduct(product.id, { category: event.target.value })} /></label>
                <label className="check-label"><input type="checkbox" checked={product.inStock} onChange={(event) => updateProduct(product.id, { inStock: event.target.checked })} /> {t('In stock')}</label>
                <div className="manager-product-actions">
                  <strong className="product-price">{money(product.price, product.currency || store?.defaultCurrency || 'USD')}</strong>
                  <button className="text-button remove-button" type="button" onClick={() => removeProduct(product)}>{t('Remove')}</button>
                </div>
              </div>
            ))}
            {!products.length && <p>{t('No products yet. Add one to get started.')}</p>}
          </div>
          <p className="manager-hint"><small>{t('Prices are shown to customers in the currency chosen here. The default currency for new products can be changed in Admin → Settings.')}</small></p>
        </section>
      )}

      {tab === 'users' && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>{t('Manage users')}</h2><p>{users.length} customer account{users.length === 1 ? '' : 's'}. Disable a user to sign them out, or delete a user to remove their account and data.</p></div>
            <button className="button button-outline" type="button" onClick={load}>{t('Refresh users')}</button>
          </div>
          <div className="order-controls">
            <input aria-label={t('Search users')} placeholder={t('Search by name, email or phone…')} value={userSearch} onChange={(event) => setUserSearch(event.target.value)} />
          </div>
          {filteredUsers.length ? filteredUsers.map((account) => (
            <div className="user-manage-row" key={account.email}>
              <span className="avatar-placeholder user-avatar" aria-hidden="true">{(account.displayName || account.email).charAt(0).toUpperCase()}</span>
              <span className="user-manage-main">
                <strong>{account.displayName || account.email.split('@')[0]}{account.disabled ? ` · ${t('Disabled')}` : ''}</strong>
                <small>{account.email}{account.phone ? ` · ${account.phone}` : ''}</small>
                <small>{t('Joined')} {new Date(account.createdAt).toLocaleString()} · {account.orderCount} {t('orders')} · {money(account.totalSpent)} spent · {account.messageCount} {t('messages')}</small>
                {account.address && <small>{account.address}</small>}
              </span>
              <span className="user-manage-actions">
                <button className="button button-outline button-small" type="button" disabled={busyUser === account.email} onClick={() => toggleUser(account)}>{account.disabled ? t('Enable') : t('Disable')}</button>
                <button className="button button-danger-outline button-small" type="button" disabled={busyUser === account.email} onClick={() => deleteUser(account)}>{t('Delete user')}</button>
              </span>
            </div>
          )) : <p>{users.length ? 'No users match your search.' : 'No customer accounts yet.'}</p>}
        </section>
      )}

      {tab === 'team' && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>{t('Our Team')}</h2><p>{t('team text')}</p></div>
            <span className="panel-actions">
              <button className="button button-outline" type="button" onClick={addTeamMember}>{t('Add team member')}</button>
              <button className="button button-yellow" type="button" onClick={saveTeam} disabled={saving}>{saving ? t('Saving…') : t('Save changes')}</button>
            </span>
          </div>
          <div className="team-editor-grid">
            {team.map((member) => (
              <div className="team-editor-card" key={member.id}>
                <div className="team-editor-photo">
                  {member.photo
                    ? <img src={member.photo} alt={member.name} />
                    : <span className="team-initials" aria-hidden="true">{initials(member.name)}</span>}
                  <label className="button button-outline button-small image-upload-button">
                    {member.photo ? t('Change photo') : t('Upload photo')}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                      const input = event.currentTarget
                      const file = input.files?.[0]
                      if (!file) return
                      try {
                        updateTeamMember(member.id, { photo: await readTeamPhoto(file) })
                        setError('')
                      } catch (cause) {
                        setError(cause.message)
                      } finally {
                        input.value = ''
                      }
                    }} />
                  </label>
                </div>
                <div className="team-editor-fields">
                  <label className="field-label">{t('Name')}<input maxLength={80} value={member.name} onChange={(event) => updateTeamMember(member.id, { name: event.target.value })} /></label>
                  <label className="field-label">{t('Role')}<input maxLength={60} value={member.role || ''} placeholder={t('Role, e.g. Founder')} onChange={(event) => updateTeamMember(member.id, { role: event.target.value })} /></label>
                  <label className="field-label">{t('Bio')}<textarea rows={3} maxLength={500} value={member.bio || ''} placeholder={t('Short bio for shoppers')} onChange={(event) => updateTeamMember(member.id, { bio: event.target.value })} /></label>
                  <label className="check-label"><input type="checkbox" checked={member.visible !== false} onChange={(event) => updateTeamMember(member.id, { visible: event.target.checked })} /> {t('Show on home page')}</label>
                </div>
                <button className="text-button remove-button" type="button" onClick={() => removeTeamMember(member.id)}>{t('Remove')}</button>
              </div>
            ))}
          </div>
          {!team.length && <p>{t('No team members yet. Add one to get started.')}</p>}
          <p><small>{t('team note')}</small></p>
        </section>
      )}

      {tab === 'videos' && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><h2>{t('Home videos')}</h2><p>{t('Upload an MP4 or WebM video (up to 2 GB). Every customer can see it, and it appears on the home page. Up to 6 videos.')}</p></div>
            <label className="button button-yellow image-upload-button">
              {uploadingVideo ? t('Uploading…') : t('Upload video')}
              <input type="file" accept="video/mp4,video/webm" disabled={uploadingVideo} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadVideo(file) }} />
            </label>
          </div>
          {videos.length ? (
            <div className="video-manager-grid">
              {videos.map((video, index) => (
                <figure className="video-manager-card" key={`${index}-${video.length}`}>
                  <video controls preload="metadata" src={video} />
                  <figcaption><span>{t('Video')} {index + 1}</span><button className="button button-danger-outline button-small" type="button" disabled={deletingVideo === String(index)} onClick={() => removeVideo(index)}>{deletingVideo === String(index) ? t('Deleting…') : t('Delete')}</button></figcaption>
                </figure>
              ))}
            </div>
          ) : <div className="empty-state"><h2>{t('No videos yet')}</h2><p>{t('Upload a video to show it to every customer on the home page.')}</p></div>}
          <p className="manager-hint"><small>{t('Videos are stored with the store data and are public to all signed-in and visiting customers.')}</small></p>
        </section>
      )}

      {imageViewer && (
        <div className="image-viewer-overlay" onClick={() => setImageViewer(null)} role="dialog" aria-modal="true" aria-label={t('Product image')}>
          <img src={imageViewer} alt="" onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </main>
  )
}

export default ManagerPage