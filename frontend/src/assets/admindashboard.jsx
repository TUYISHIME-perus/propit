export default function AdminDashboard({ t, adminTab, setAdminTab, products, pendingOrders, adminUsers, unread, confirmingOrderId, confirmPayment, orders, orderCurrency, adminOrderSearch, adminOrderStatus, userSearch, setUserSearch, formatDate, money, setAdminOrderSearch, setAdminOrderStatus, setExpandedAdminOrderId, uploadList, homePhotos, videos, store, setStore, profileForm, displayName, user, cartCount, saveStore, saving, signOut, inStockCount, totalSales, loadUsers, updatingOrderId, toggleUserDisabled, deleteUserAdmin, setChatPeer, setView, loadOrders, deleteAllOrders, deletingAllOrders, expandedAdminOrderId, updateOrderStatus, deleteOrderAdmin, loadMessages, conversations, chatPeer, setReplyingTo, setOpenMenuId, renderChatThread, error, loadUploads, formatBytes, uploadBusy, handleUploadFile, viewUpload, deletingUploadId, deleteUpload, viewedUpload, setViewedUpload, photoDragActive, setPhotoDragActive, uploadPhotoFiles, uploadingPhotos, addingHomePhoto, addHomePhotos, deleteHomePhoto, uploadingVideo, uploadVideo, deleteVideo, addTeamMember, updateTeamMember, readTeamPhoto, setError, initials, removeTeamMember, readLogoImage, setNotice, saveProfile, savingProfile, readProductImage, setProfileForm, renderAppearancePanel, isHexColor, setProduct, productArt }) {
  const navItems = [
    { id: 'overview', label: t('Dashboard'), icon: '▦' },
    { id: t('products'), label: t('Products'), icon: '▤', badge: products.length || '' },
    { id: 'users', label: t('Users'), icon: '◎', badge: adminUsers.length || '' },
    { id: 'orders', label: t('Orders'), icon: '▧', badge: pendingOrders.length || '' },
    { id: 'chat', label: t('Chat'), icon: '✉', badge: unread || '' },
    { id: 'uploads', label: t('Uploads & logs'), icon: '⬆', badge: uploadList.length || '' },
    { id: 'photos', label: t('Photos'), icon: '▣', badge: (uploadList.filter((item) => item.kind === 'image').length + homePhotos.length) || '' },
    { id: 'videos', label: t('Videos'), icon: '▶', badge: videos.length || '' },
    { id: 'team', label: t('Our Team'), icon: '👥', badge: (store?.team || []).length || '' },
    { id: 'home', label: t('Home photos'), icon: '⌂', badge: homePhotos.length || '' },
    { id: 'story', label: t('Our Story'), icon: '✎', badge: (store?.about || []).length || '' },
    { id: 'footer', label: t('Footer'), icon: '▥', badge: (store?.footer || []).length || '' },
    { id: 'settings', label: t('Settings'), icon: '⚙' },
  ]
  const tabTitles = {
    overview: [ t('Dashboard'), t('overview subtitle')],
    products: [ t('Products'), t('products subtitle')],
    users: [ t('Users'), t('users subtitle')],
    orders: [ t('Orders'), t('orders subtitle')],
    chat: [ t('Chat'), t('chat subtitle')],
    uploads: [ t('Uploads & logs'), t('uploads subtitle')],
    photos: [ t('Photos'), t('photos subtitle')],
    videos: [ t('Videos'), t('videos subtitle')],
    team: [ t('Our Team'), t('team subtitle')],
    home: [ t('Home photos'), t('home subtitle')],
    story: [ t('Our Story'), t('story subtitle')],
    footer: [ t('Footer'), t('footer subtitle')],
    settings: [ t('Settings'), t('settings admin subtitle')],
  }
  const [tabTitle, tabSubtitle] = tabTitles[adminTab] || tabTitles.overview
  const adminOrderStatuses = ['All', 'Awaiting payment', 'Paid', 'Delivered', 'Cancelled']
  const filteredAdminOrders = orders.filter((order) => {
    const matchesStatus = adminOrderStatus === 'All' || order.status === adminOrderStatus
    const haystack = `${order.id} ${order.status} ${order.email || ''} ${order.customer?.name || ''} ${order.customer?.address || ''} ${(order.items || []).map((item) => item.name).join(' ')}`.toLowerCase()
    return matchesStatus && (!adminOrderSearch.trim() || haystack.includes(adminOrderSearch.trim().toLowerCase()))
  })
  const filteredUsers = adminUsers.filter((account) => {
    const haystack = `${account.email} ${account.displayName || ''} ${account.phone || ''}`.toLowerCase()
    return !userSearch.trim() || haystack.includes(userSearch.trim().toLowerCase())
  })
  const makeBlockUpdater = (key) => (id, patch) => setStore((current) => ({
    ...current,
    [key]: patch === null
      ? (current[key] || []).filter((block) => block.id !== id)
      : (current[key] || []).map((block) => block.id === id ? { ...block, ...patch } : block),
  }))
  const updateFooterBlock = makeBlockUpdater('footer')
  const updateAboutBlock = makeBlockUpdater('about')
  const renderBlocksEditor = (blocks, onChange, showUrl) => (
    <div className="blocks-editor">
      {(blocks || []).map((block) => (
        <div className="text-block-card" key={block.id}>
          <label className="field-label">{t('Title')}<input maxLength={80} value={block.title} onChange={(event) => onChange(block.id, { title: event.target.value })} /></label>
          <label className="field-label">{t('Text')}<textarea rows="3" maxLength={1000} value={block.text} onChange={(event) => onChange(block.id, { text: event.target.value })} /></label>
          {showUrl && <label className="field-label">{t('Link URL (optional)')}<input maxLength={500} value={block.url || ''} placeholder="https://example.com or /your-page" onChange={(event) => onChange(block.id, { url: event.target.value })} /></label>}
          <button className="text-button remove-button" type="button" onClick={() => onChange(block.id, null)}>{t('Remove block')}</button>
        </div>
      ))}
      {!(blocks || []).length && <p>{t('No blocks yet. Add one below.')}</p>}
    </div>
  )

  return (
    <main className="page-content admin-page dashboard-page">
      <div className="dashboard-layout admin-layout">
        <aside className="dashboard-sidebar admin-sidebar" aria-label="Admin">
          <div className="sidebar-profile">
            {profileForm.avatar
              ? <img className="avatar-preview" src={profileForm.avatar} alt="Admin profile" />
              : <span className="avatar-placeholder" aria-hidden="true">{(displayName || '?').charAt(0).toUpperCase()}</span>}
            <div className="sidebar-profile-info">
              <strong>{displayName}</strong>
              <span>{user?.email}</span>
              <small>{t('Administrator')}</small>
            </div>
          </div>
          <nav className="sidebar-nav" aria-label="Admin sections">
            {navItems.map((item) => (
              <button type="button" key={item.id} className={adminTab === item.id ? 'sidebar-link selected' : 'sidebar-link'} onClick={() => setAdminTab(item.id)}>
                <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {!!item.badge && <span className="sidebar-badge">{item.badge}</span>}
              </button>
            ))}
            <button type="button" className="sidebar-link" onClick={() => setView('manager')}>
              <span className="sidebar-link-icon" aria-hidden="true">🗂</span>
              <span>{t('Manager page')}</span>
            </button>
            <button type="button" className="sidebar-link" onClick={() => setView('home')}>
              <span className="sidebar-link-icon" aria-hidden="true">→</span>
              <span>{t('View shop')}</span>
            </button>
            <button type="button" className="sidebar-link" onClick={() => setView('cart')}>
              <span className="sidebar-link-icon" aria-hidden="true">♧</span>
              <span>{t('My cart')}</span>
              {!!cartCount && <span className="sidebar-badge">{cartCount}</span>}
            </button>
          </nav>
          <div className="sidebar-account">
            <p><span>{t('Users')}</span><strong>{adminUsers.length}</strong></p>
            <p><span>{t('Awaiting payment')}</span><strong>{pendingOrders.length}</strong></p>
            <p><span>{t('Unread chat')}</span><strong>{unread}</strong></p>
            <button className="button button-yellow full-width" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save changes')}</button>
            <button className="button button-outline full-width" type="button" onClick={signOut}>{t('Sign out')}</button>
          </div>
        </aside>

        <div className="dashboard-main">
          <div className="section-heading">
            <div><span className="eyebrow">{t('Account').toUpperCase()}</span><h1>{tabTitle}</h1><p className="dashboard-email">{tabSubtitle}</p></div>
          </div>

          {adminTab === 'overview' && (
            <>
              <section className="admin-stats" aria-label="Store overview">
                <article className="admin-stat"><span>{t('Products')}</span><strong>{products.length} <small>({inStockCount} {t('in stock')})</small></strong></article>
                <article className="admin-stat"><span>{t('Users')}</span><strong>{adminUsers.length}</strong></article>
                <article className="admin-stat"><span>{t('Orders awaiting payment')}</span><strong>{pendingOrders.length}</strong></article>
                <article className="admin-stat"><span>{t('Order value')}</span><strong>{money(totalSales)}</strong></article>
              </section>
              {unread > 0 && <button className="dashboard-alert" type="button" onClick={() => setAdminTab('chat')}>{t('You have')} {unread} {t('unread chat messages from support. Open chat →')}</button>}
              <div className="dashboard-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading"><div><h2>{t('Awaiting payment')}</h2><p>{t('confirm payment text')}</p></div><button className="text-button" type="button" onClick={() => setAdminTab('orders')}>{t('All orders')}</button></div>
                  {pendingOrders.length ? pendingOrders.slice(0, 5).map((order) => (
                    <div className="mini-row admin-mini-row" key={order.id}>
                      <span><strong>{order.id}</strong><small>{order.customer?.name} · {formatDate(order.createdAt)}</small></span>
                      <strong>{money(order.total, orderCurrency(order))}</strong>
                      <button className="button button-yellow button-small" type="button" disabled={confirmingOrderId === order.id} onClick={() => confirmPayment(order)}>{confirmingOrderId === order.id ? t('Confirming…') : t('Confirm payment')}</button>
                    </div>
                  )) : <p>{t('No orders are awaiting payment right now.')}</p>}
                </section>
                <section className="admin-panel">
                  <div className="admin-panel-heading"><div><h2>{t('Recent orders')}</h2></div><button className="text-button" type="button" onClick={() => setAdminTab('orders')}>{t('Manage orders')}</button></div>
                  {orders.length ? orders.slice(0, 5).map((order) => (
                    <button className="mini-row" type="button" key={order.id} onClick={() => { setAdminTab('orders'); setAdminOrderSearch(order.id); setAdminOrderStatus('All'); setExpandedAdminOrderId(order.id) }} aria-label={`Manage order ${order.id}`}><span><strong>{order.id}</strong><small>{order.customer?.name} · {formatDate(order.createdAt)}</small></span><span className={`status-chip status-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{t(order.status)}</span><strong>{money(order.total, orderCurrency(order))}</strong></button>
                  )) : <p>No orders have been placed yet.</p>}
                </section>
                <section className="admin-panel">
                  <h2>{t('Quick links')}</h2>
                  <div className="quick-links">
                    <button type="button" onClick={() => setAdminTab('users')}>Manage users ({adminUsers.length})</button>
                    <button type="button" onClick={() => setAdminTab('chat')}>{t('Customer chat')}{unread ? ` (${unread} unread)` : ''}</button>
                    <button type="button" onClick={() => setAdminTab('photos')}>{t('Upload photos')}{uploadList.filter((item) => item.kind === 'image').length ? ` (${uploadList.filter((item) => item.kind === 'image').length})` : ''}</button>
                    <button type="button" onClick={() => setAdminTab('uploads')}>{t('Upload photos & logs')}</button>
                    <button type="button" onClick={() => setAdminTab('home')}>{t('Home page photos')}{homePhotos.length ? ` (${homePhotos.length})` : ''}</button>
                    <button type="button" onClick={() => setAdminTab('story')}>{t('Edit Our Story')}</button>
                    <button type="button" onClick={() => setAdminTab('footer')}>{t('Edit footer')}</button>
                    <button type="button" onClick={() => setAdminTab('settings')}>{t('Settings & logo')}</button>
                  </div>
                </section>
                <section className="admin-panel">
                  <h2>{t('Latest customers')}</h2>
                  {adminUsers.length ? adminUsers.slice(0, 5).map((account) => (
                    <button className="mini-row" type="button" key={account.email} onClick={() => setAdminTab('users')} aria-label={`Manage user ${account.email}`}><span><strong>{account.displayName || account.email}</strong><small>{account.email} · {account.orderCount} order{account.orderCount === 1 ? '' : 's'}</small></span><strong>{money(account.totalSpent)}</strong></button>
                  )) : <p>{t('No customer accounts yet. New sign-ups will appear here.')}</p>}
                </section>
              </div>
            </>
          )}

          {adminTab === 'products' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Products')}</h2><p>{t('products text')}</p></div>
                <span className="panel-actions">
                  <button className="button button-outline" type="button" onClick={() => setStore({ ...store, products: [...products, { id: Date.now(), name: 'New product', description: '', price: 0, image: null, inStock: true, category: 'General' }] })}>{t('Add product')}</button>
                  <button className="button button-yellow" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save changes')}</button>
                </span>
              </div>
              <div className="admin-products">{products.map((product) => (
                <div className="admin-product" key={product.id}>
                  <div className="admin-product-image">
                    <img src={product.image || productArt[products.indexOf(product) % productArt.length]} alt={`${product.name} preview`} />
                    <label className="button button-outline image-upload-button">
                      {product.image ? t('Change image') : t('Upload image')}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={async (event) => {
                          const input = event.currentTarget
                          const file = input.files?.[0]
                          if (!file) return
                          try {
                            const image = await readProductImage(file)
                            setProduct(product.id, { image })
                            setError('')
                          } catch (cause) {
                            setError(cause.message)
                          } finally {
                            input.value = ''
                          }
                        }}
                      />
                    </label>
                  </div>
                  <label className="field-label">{t('Product name')}<input value={product.name} onChange={(event) => setProduct(product.id, { name: event.target.value })} /></label>
                  <label className="field-label price-field">{t('Price')}<input type="number" min="0" step="0.01" value={product.price} onChange={(event) => setProduct(product.id, { price: Number(event.target.value) })} /></label>
                  <label className="field-label">{t('Currency')}
                    <select value={product.currency || store?.defaultCurrency || 'USD'} onChange={(event) => setProduct(product.id, { currency: event.target.value })}>
                      <option value="USD">USD — Dollar</option>
                      <option value="RWF">RWF — Rwandan Franc</option>
                    </select>
                  </label>
                  <label className="field-label">{t('Color')}
                    <span className="color-picker-row">
                      <input type="color" value={isHexColor(product.color) ? product.color : '#ffffff'} onChange={(event) => setProduct(product.id, { color: event.target.value })} aria-label={`${t('Color')} for ${product.name}`} />
                      <input maxLength={7} value={product.color || ''} placeholder="#RRGGBB" aria-label={`${t('Color')} hex for ${product.name}`} onChange={(event) => setProduct(product.id, { color: event.target.value })} />
                    </span>
                  </label>
                  <label className="field-label">{t('Category')}<input value={product.category} onChange={(event) => setProduct(product.id, { category: event.target.value })} /></label>
                  <label className="field-label product-description-field">{t('Description')}<textarea rows="3" maxLength="2000" value={product.description || ''} onChange={(event) => setProduct(product.id, { description: event.target.value })} placeholder={t('Describe this product for shoppers')} /></label>
                  <label className="check-label"><input type="checkbox" checked={product.inStock} onChange={(event) => setProduct(product.id, { inStock: event.target.checked })} /> {t('In stock')}</label>
                  <button className="text-button remove-button" type="button" onClick={() => setStore({ ...store, products: products.filter((item) => item.id !== product.id) })}>{t('Remove')}</button>
                </div>
              ))}</div>
            </section>
          )}

          {adminTab === 'users' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Manage users')}</h2><p>{adminUsers.length} customer account{adminUsers.length === 1 ? '' : 's'}. Disable a user to sign them out, or delete a user to remove their account, orders, messages and uploads.</p></div><button className="button button-outline" type="button" onClick={loadUsers}>{t('Refresh users')}</button></div>
              <div className="order-controls">
                <input aria-label={t('Search users')} placeholder={t('Search by name, email or phone…')} value={userSearch} onChange={(event) => setUserSearch(event.target.value)} />
              </div>
              {filteredUsers.length ? filteredUsers.map((account) => (
                <div className="user-manage-row" key={account.email}>
                  <span className="avatar-placeholder user-avatar" aria-hidden="true">{(account.displayName || account.email).charAt(0).toUpperCase()}</span>
                  <span className="user-manage-main">
                    <strong>{account.displayName || account.email.split('@')[0]}{account.disabled ? ' · Disabled' : ''}</strong>
                    <small>{account.email}{account.phone ? ` · ${account.phone}` : ''}</small>
                    <small>{t('Joined')} {formatDate(account.createdAt)} · {account.orderCount} order{account.orderCount === 1 ? '' : 's'} · {money(account.totalSpent)} spent · {account.messageCount} message{account.messageCount === 1 ? '' : 's'}</small>
                    {account.address && <small>{account.address}</small>}
                  </span>
                  <span className="user-manage-actions">
                    <button className="button button-outline button-small" type="button" onClick={() => { setChatPeer(account.email); setAdminTab('chat') }}>{t('Chat')}</button>
                    <button className="button button-outline button-small" type="button" disabled={updatingOrderId === account.email} onClick={() => toggleUserDisabled(account)}>{account.disabled ? t('Enable') : t('Disable')}</button>
                    <button className="button button-danger-outline button-small" type="button" disabled={updatingOrderId === account.email} onClick={() => deleteUserAdmin(account)}>{t('Delete user')}</button>
                  </span>
                </div>
              )) : <p>{adminUsers.length ? 'No users match your search.' : 'No customer accounts yet. Users appear here after they sign up.'}</p>}
            </section>
          )}

          {adminTab === 'orders' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Orders')}</h2><p>{orders.length} order{orders.length === 1 ? '' : 's'} · {pendingOrders.length} awaiting payment. Confirm payment, change status, chat with the customer, delete one order or all orders.</p></div><span className="panel-actions"><button className="button button-outline" type="button" onClick={loadOrders}>{t('Refresh orders')}</button><button className="button button-danger-outline" type="button" disabled={!orders.length || deletingAllOrders} onClick={deleteAllOrders}>{deletingAllOrders ? t('Deleting…') : `${t('Delete all orders')} (${orders.length})`}</button></span></div>
              {orders.length ? (
                <>
                  <div className="order-controls">
                    <input aria-label={t('Search orders')} placeholder={t('Search by order number, customer, email or product…')} value={adminOrderSearch} onChange={(event) => setAdminOrderSearch(event.target.value)} />
                    <div className="category-list order-status-list" aria-label="Filter orders by status">
                      {adminOrderStatuses.map((status) => (
                        <button type="button" key={status} className={adminOrderStatus === status ? 'category-chip selected' : 'category-chip'} onClick={() => setAdminOrderStatus(status)}>{status}</button>
                      ))}
                    </div>
                  </div>
                  {filteredAdminOrders.length ? filteredAdminOrders.map((order) => {
                    const expanded = expandedAdminOrderId === order.id
                    const busy = updatingOrderId === order.id
                    return (
                      <article className="my-order" key={order.id}>
                        <div className="my-order-head">
                          <span><strong>{order.id}</strong><small>{formatDate(order.createdAt)}</small></span>
                          <span className={`status-chip status-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{t(order.status)}</span>
                          <strong>{money(order.total, orderCurrency(order))}</strong>
                        </div>
                        <p className="my-order-item"><span>{t('Customer')}</span><strong>{order.customer?.name} · {order.email}</strong></p>
                        <p className="my-order-item"><span>{t('Delivery to')}</span><strong>{order.customer?.address}</strong></p>
                        {expanded && (
                          <>
                            {(order.items || []).map((item) => <p className="my-order-item" key={item.id}><span>{item.name} × {item.quantity}</span><strong>{money(item.price * item.quantity, orderCurrency(order))}</strong></p>)}
                            <div className="order-actions">
                              {order.status === 'Awaiting payment' && (
                                <button className="button button-yellow" type="button" disabled={confirmingOrderId === order.id} onClick={() => confirmPayment(order)}>{confirmingOrderId === order.id ? t('Confirming…') : t('Confirm payment received')}</button>
                              )}
                              <label className="status-select-label">{t('Status')}
                                <select aria-label={`Status for order ${order.id}`} value={order.status} disabled={busy} onChange={(event) => updateOrderStatus(order, event.target.value)}>
                                  {['Awaiting payment', 'Paid', 'Delivered', 'Cancelled'].map((status) => <option key={status} value={status}>{status}</option>)}
                                </select>
                              </label>
                              {order.email && <button className="button button-outline" type="button" onClick={() => { setChatPeer(order.email); setAdminTab('chat') }}>{t('Chat with customer')}</button>}
                              <button className="button button-danger-outline" type="button" disabled={busy} onClick={() => deleteOrderAdmin(order)}>{busy ? t('Deleting…') : t('Delete order')}</button>
                            </div>
                          </>
                        )}
                        <button className="text-button order-toggle" type="button" onClick={() => setExpandedAdminOrderId(expanded ? null : order.id)}>{expanded ? t('Hide details ↑') : t('View details & manage ↓')}</button>
                      </article>
                    )
                  }) : <p className="empty-inline">{t('No orders match your search. Try another term or status.')}</p>}
                </>
              ) : <p>{error ? 'Orders could not be loaded. Use Refresh orders to try again.' : 'No orders have been placed yet.'}</p>}
            </section>
          )}

          {adminTab === 'chat' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Support chat inbox')}</h2><p>Reply to customers who message from their dashboard chat. On any message, the ⋮ menu offers Reply, Forward, Edit and Delete.</p></div><button className="button button-outline" type="button" onClick={loadMessages}>{t('Refresh chat')}</button></div>
              <div className="admin-chat-layout">
                <div className="conversation-list">
                  {conversations.length ? conversations.map((conversation) => (
                    <button type="button" key={conversation.email} className={chatPeer === conversation.email ? 'conversation-item selected' : 'conversation-item'} onClick={() => { setChatPeer(conversation.email); setReplyingTo(null); setOpenMenuId('') }}>
                      <span><strong>{conversation.displayName}</strong><small>{conversation.email}</small></span>
                      {conversation.lastText && <span className="conversation-last">{conversation.lastText}</span>}
                      {conversation.unread > 0 && <span className="unread-badge">{conversation.unread} new</span>}
                    </button>
                  )) : <p>{t('No customer conversations yet.')}</p>}
                </div>
                {renderChatThread('Customer')}
              </div>
            </section>
          )}

          {adminTab === 'uploads' && (
            <>
              <section className="admin-panel">
                <div className="admin-panel-heading"><div><h2>{t('Upload a photo or log file')}</h2><p>{t('uploads text')}</p></div><button className="button button-outline" type="button" onClick={() => { loadUploads(); loadMessages() }}>{t('Refresh')}</button></div>
                <label className="button button-yellow image-upload-button">
                  {uploadBusy ? t('Uploading…') : t('Upload photo / log file')}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,.log,.txt,.json,.csv,.md,text/plain"
                    disabled={uploadBusy}
                    onChange={handleUploadFile}
                  />
                </label>
                {uploadList.length ? uploadList.map((upload) => (
                  <div className="mini-row admin-mini-row" key={upload.id}>
                    <span><strong>{upload.name}</strong><small>{upload.kind} · uploaded by {upload.email} · {formatDate(upload.createdAt)} · {formatBytes(upload.size)}{upload.lineCount ? ` · ${upload.lineCount} lines` : ''}</small>{upload.excerpt && <small className="conversation-last">{upload.excerpt}</small>}</span>
                    <span className="panel-actions">
                      <button className="button button-outline button-small" type="button" onClick={() => viewUpload(upload)}>{t('View in browser')}</button>
                      <button className="button button-danger-outline button-small" type="button" disabled={deletingUploadId === upload.id} onClick={() => deleteUpload(upload)}>{deletingUploadId === upload.id ? t('Deleting…') : t('Delete')}</button>
                    </span>
                  </div>
                )) : <p>{t('uploads empty text')}</p>}
              </section>
              {viewedUpload && (
                <section className="admin-panel upload-viewer-panel">
                  <div className="admin-panel-heading"><div><h2>{viewedUpload.name}</h2><p>{viewedUpload.kind} · {formatBytes(viewedUpload.size)} · {formatDate(viewedUpload.createdAt)}</p></div><button className="button button-outline" type="button" onClick={() => setViewedUpload(null)}>{t('Close viewer')}</button></div>
                  {viewedUpload.kind === 'image' && viewedUpload.dataUrl
                    ? <img className="upload-preview" src={viewedUpload.dataUrl} alt={viewedUpload.name} />
                    : viewedUpload.kind === 'video' && viewedUpload.dataUrl
                      ? <video className="upload-preview" controls src={viewedUpload.dataUrl} alt={viewedUpload.name} />
                      : <pre className="log-viewer">{viewedUpload.text || t('This file has no readable text content.')}</pre>}
                </section>
              )}
            </>
          )}

          {adminTab === 'photos' && (
            <>
              <section className="admin-panel">
                <div className="admin-panel-heading"><div><h2>{t('Upload photos here')}</h2><p>{t('photos text')}</p></div><button className="button button-outline" type="button" onClick={() => loadUploads()}>{t('Refresh')}</button></div>
                <div
                  className={photoDragActive ? 'photo-dropzone active' : 'photo-dropzone'}
                  onDragOver={(event) => { event.preventDefault(); setPhotoDragActive(true) }}
                  onDragLeave={() => setPhotoDragActive(false)}
                  onDrop={(event) => { event.preventDefault(); setPhotoDragActive(false); void uploadPhotoFiles([...(event.dataTransfer.files || [])]) }}
                >
                  <strong>{t('Drag & drop photos here')}</strong>
                  <span>{t('photos drop hint')}</span>
                  <label className="button button-yellow image-upload-button">
                    {uploadingPhotos ? t('Uploading photos…') : t('Choose photo(s) to upload')}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingPhotos}
                      onChange={(event) => { const files = [...(event.currentTarget.files || [])]; event.currentTarget.value = ''; void uploadPhotoFiles(files) }}
                    />
                  </label>
                </div>
                <p><small>{t('photos note')}</small></p>
              </section>

              <section className="admin-panel">
                <div className="admin-panel-heading"><div><h2>{t('Where each photo goes')}</h2><p>{t('photos destinations text')}</p></div></div>
                <div className="photo-destination">
                  <div className="photo-destination-info">
                    <strong>{t('Home page photos')}{homePhotos.length ? ` (${homePhotos.length})` : ''}</strong>
                    <small>{t('home destination text')}</small>
                  </div>
                  <span className="panel-actions">
                    <label className="button button-outline image-upload-button">
                      {addingHomePhoto ? t('Adding…') : t('Upload photo(s)')}
                      <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={addingHomePhoto} onChange={(event) => { const files = [...(event.currentTarget.files || [])]; event.currentTarget.value = ''; void addHomePhotos(files) }} />
                    </label>
                    <button className="button button-outline" type="button" onClick={() => setAdminTab('home')}>{t('Open Home photos')}</button>
                  </span>
                </div>
                <div className="photo-destination">
                  <div className="photo-destination-info">
                    <strong>{t('Product photos')}</strong>
                    <small>{t('product destination text')}</small>
                  </div>
                  <button className="button button-outline" type="button" onClick={() => setAdminTab('products')}>{t('Go to Products')}</button>
                </div>
                <div className="photo-destination">
                  <div className="photo-destination-info">
                    <strong>{t('Shop logo')}</strong>
                    <small>{t('logo destination text')}</small>
                  </div>
                  <span className="panel-actions">
                    {store?.logo && <img className="logo-preview photo-destination-logo" src={store.logo} alt="Store logo" />}
                    <button className="button button-outline" type="button" onClick={() => setAdminTab('settings')}>{t('Open Settings')}</button>
                  </span>
                </div>
              </section>

              <section className="admin-panel">
                <div className="admin-panel-heading"><div><h2>{t('Uploaded photos')}</h2><p>{t('photos gallery text')}</p></div><button className="button button-outline" type="button" onClick={() => setAdminTab('uploads')}>{t('Uploads & logs')}</button></div>
                {uploadList.filter((item) => item.kind === 'image').length ? (
                  <div className="home-photo-grid">
                    {uploadList.filter((item) => item.kind === 'image').map((upload) => (
                      <figure className="home-photo-thumb" key={upload.id}>
                        {upload.dataUrl
                          ? <img src={upload.dataUrl} alt={upload.name} />
                          : <span className="photo-placeholder" aria-hidden="true">▣</span>}
                        <figcaption>{upload.name}</figcaption>
                        <small>{formatDate(upload.createdAt)} · {formatBytes(upload.size)}</small>
                        <span className="panel-actions">
                          <button className="button button-outline button-small" type="button" onClick={() => viewUpload(upload)}>{t('View in browser')}</button>
                          <button className="button button-danger-outline button-small" type="button" disabled={deletingUploadId === upload.id} onClick={() => deleteUpload(upload)}>{deletingUploadId === upload.id ? t('Deleting…') : t('Delete')}</button>
                        </span>
                      </figure>
                    ))}
                  </div>
                ) : <p>{t('photos empty text')}</p>}
              </section>

              {viewedUpload && viewedUpload.kind === 'image' && (
                <section className="admin-panel upload-viewer-panel">
                  <div className="admin-panel-heading"><div><h2>{viewedUpload.name}</h2><p>{formatBytes(viewedUpload.size)} · {formatDate(viewedUpload.createdAt)}</p></div><button className="button button-outline" type="button" onClick={() => setViewedUpload(null)}>{t('Close viewer')}</button></div>
                  {viewedUpload.dataUrl && <img className="upload-preview" src={viewedUpload.dataUrl} alt={viewedUpload.name} />}
                </section>
              )}
            </>
          )}

          {adminTab === 'videos' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Home videos')}</h2><p>{t('videos text')}</p></div>
                <label className="button button-yellow image-upload-button">
                  {uploadingVideo ? t('Uploading…') : t('Upload video')}
                  <input type="file" accept="video/mp4,video/webm" disabled={uploadingVideo} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; void uploadVideo(file) }} />
                </label>
              </div>
              {videos.length ? (
                <div className="video-manager-grid">
                  {videos.map((video, index) => (
                    <figure className="video-manager-card" key={`${index}-${video.length}`}>
                      <video controls preload="metadata" src={video} title={`${t('Video')} ${index + 1}`} />
                      <figcaption><span>{t('Video')} {index + 1}</span><button className="button button-danger-outline button-small" type="button" onClick={() => deleteVideo(index)}>{t('Delete')}</button></figcaption>
                    </figure>
                  ))}
                </div>
              ) : <p>{t('videos empty text')}</p>}
              <p><small>{t('videos note')}</small></p>
            </section>
          )}

          {adminTab === 'team' && (
            <section className="admin-panel">
              <div className="admin-panel-heading">
                <div><h2>{t('Our Team')}</h2><p>{t('team text')}</p></div>
                <span className="panel-actions">
                  <button className="button button-outline" type="button" onClick={addTeamMember}>{t('Add team member')}</button>
                  <button className="button button-yellow" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save changes')}</button>
                </span>
              </div>
              <div className="team-editor-grid">
                {(store?.team || []).map((member) => (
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
              {!(store?.team || []).length && <p>{t('No team members yet. Add one to get started.')}</p>}
              <p><small>{t('team note')}</small></p>
            </section>
          )}

          {adminTab === 'home' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Home page photos')}</h2><p>Uploaded photos are saved automatically and displayed on the home page — in the hero (cycling every 5 seconds, with dots) and in the photo gallery below it. Upload at least five photos: upload several at once, or come back and add more any time, up to 12.</p></div>
                <span className="panel-actions">
                  <label className="button button-outline image-upload-button">
                    {addingHomePhoto ? t('Adding…') : t('Upload photo(s)')}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      disabled={addingHomePhoto}
                      onChange={(event) => { const files = [...(event.currentTarget.files || [])]; event.currentTarget.value = ''; void addHomePhotos(files) }}
                    />
                  </label>
                  <button className="button button-yellow" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save changes')}</button>
                </span>
              </div>
              {homePhotos.length ? (
                <div className="home-photo-grid">
                  {homePhotos.map((photo, index) => (
                    <figure className="home-photo-thumb" key={index}>
                      <img src={photo} alt={`Home page photo ${index + 1}`} />
                      <figcaption>{t('Photo')} {index + 1}</figcaption>
                      <button className="button button-danger-outline button-small" type="button" onClick={() => void deleteHomePhoto(index)}>{t('Delete')}</button>
                    </figure>
                  ))}
                </div>
              ) : <p>{t('home empty text')}</p>}
              {homePhotos.length < 5 && <p className="manager-hint"><small>{t('home minimum photos text')}</small></p>}
              <p><small>JPG, PNG or WebP, up to 3 MB each, up to 12 photos. Photos save automatically — no extra “Save changes” needed for them.</small></p>
            </section>
          )}

          {adminTab === 'story' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Our Story page')}</h2><p>{t('story text')}</p></div>
                <span className="panel-actions">
                  <button className="button button-outline" type="button" disabled={(store?.about || []).length >= 12} onClick={() => setStore({ ...store, about: [...(store.about || []), { id: Date.now(), title: 'New section', text: 'Add your text here.' }] })}>{t('Add story block')}</button>
                  <button className="button button-yellow" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save story')}</button>
                </span>
              </div>
              <label className="field-label">{t('Page heading')}<input maxLength={120} value={store?.storyTitle || ''} placeholder="Good finds, made simple." onChange={(event) => setStore({ ...store, storyTitle: event.target.value })} /></label>
              <label className="field-label">{t('Intro text')}<textarea rows="4" maxLength={1000} value={store?.storyIntro || ''} placeholder="A thoughtfully curated shop…" onChange={(event) => setStore({ ...store, storyIntro: event.target.value })} /></label>
              <h2>{t('Story blocks')}</h2>
              {renderBlocksEditor(store?.about || [], updateAboutBlock, false)}
            </section>
          )}

          {adminTab === 'footer' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Footer')}</h2><p>{t('footer text')}</p></div>
                <span className="panel-actions">
                  <button className="button button-outline" type="button" disabled={(store?.footer || []).length >= 12} onClick={() => setStore({ ...store, footer: [...(store.footer || []), { id: Date.now(), title: 'New link', text: 'Add your text or link label here.', url: '' }] })}>{t('Add footer block')}</button>
                  <button className="button button-yellow" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save footer')}</button>
                </span>
              </div>
              {renderBlocksEditor(store?.footer || [], updateFooterBlock, true)}
              <p><small>{t('footer tip')}</small></p>
            </section>
          )}

          {adminTab === 'settings' && (
            <>
              {renderAppearancePanel()}
              <section className="admin-panel">
                <div className="admin-panel-heading"><div><h2>{t('Shop name, logo & payment')}</h2><p>{t('shop settings text')}</p></div><button className="button button-yellow" type="button" onClick={saveStore} disabled={saving}>{saving ? t('Saving…') : t('Save settings')}</button></div>
                <div className="settings-avatar-row">
                  {store?.logo
                    ? <img className="logo-preview" src={store.logo} alt="Store logo" />
                    : <span className="logo-placeholder" aria-hidden="true">{t('No logo')}</span>}
                  <div className="settings-avatar-actions">
                    <label className="button button-outline image-upload-button">
                      {t('Upload logo photo')}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/svg+xml"
                        onChange={async (event) => {
                          const input = event.currentTarget
                          const file = input.files?.[0]
                          if (!file) return
                          try {
                            const logo = await readLogoImage(file)
                            setStore((current) => ({ ...current, logo }))
                            setError('')
                            setNotice('Logo selected. Use “Save settings” to publish it.')
                          } catch (cause) {
                            setError(cause.message)
                          } finally {
                            input.value = ''
                          }
                        }}
                      />
                    </label>
                    {store?.logo && <button className="text-button" type="button" onClick={() => setStore((current) => ({ ...current, logo: null }))}>{t('Remove logo')}</button>}
                    <small>{t('logo formats note')}</small>
                  </div>
                </div>
                <label className="field-label">Mobile payment phone number
                  <input value={store?.payPhone || ''} onChange={(event) => setStore({ ...store, payPhone: event.target.value })} placeholder="+250 7XX XXX XXX" />
                </label>
                <label className="field-label">{t('Shop name')}
                  <input maxLength={60} value={store?.siteName || ''} onChange={(event) => setStore({ ...store, siteName: event.target.value })} placeholder="Your shop name" />
                </label>
                <label className="field-label">{t('Default currency for new products')}
                  <select value={store?.defaultCurrency || 'USD'} onChange={(event) => setStore({ ...store, defaultCurrency: event.target.value })}>
                    <option value="USD">USD — US Dollar</option>
                    <option value="RWF">RWF — Rwandan Franc</option>
                  </select>
                </label>
                <p><small>{t('currency note')}</small></p>
                <p><small>{t('shop name note')}</small></p>
              </section>
              <form className="admin-panel settings-form" onSubmit={saveProfile}>
                <div className="admin-panel-heading"><div><h2>{t('Admin profile')}</h2><p>{t('admin profile text')}</p></div></div>
                <div className="settings-avatar-row">
                  {profileForm.avatar
                    ? <img className="avatar-preview large" src={profileForm.avatar} alt="Admin profile" />
                    : <span className="avatar-placeholder large" aria-hidden="true">{(profileForm.displayName || displayName || '?').charAt(0).toUpperCase()}</span>}
                  <div className="settings-avatar-actions">
                    <label className="button button-outline image-upload-button">
                      {t('Upload photo')}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                        const input = event.currentTarget
                        const file = input.files?.[0]
                        if (!file) return
                        try {
                          const avatar = await readProductImage(file)
                          setProfileForm((current) => ({ ...current, avatar }))
                          setError('')
                        } catch (cause) {
                          setError(cause.message)
                        } finally {
                          input.value = ''
                        }
                      }} />
                    </label>
                    {profileForm.avatar && <button className="text-button" type="button" onClick={() => setProfileForm((current) => ({ ...current, avatar: null }))}>{t('Remove photo')}</button>}
                    <small>JPG, PNG, or WebP, up to 3 MB.</small>
                  </div>
                </div>
                <label className="field-label">{t('Display name')}<input value={profileForm.displayName} maxLength={80} onChange={(event) => setProfileForm({ ...profileForm, displayName: event.target.value })} /></label>
                <label className="field-label">{t('Phone')}<input value={profileForm.phone} maxLength={30} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} placeholder="+250 ..." /></label>
                <label className="field-label">{t('Address')}<textarea rows="2" maxLength={500} value={profileForm.address} onChange={(event) => setProfileForm({ ...profileForm, address: event.target.value })} /></label>
                <label className="field-label">{t('Bio')}<textarea rows="2" maxLength={500} value={profileForm.bio} onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })} /></label>
                <fieldset className="preferences-fieldset">
                  <legend>{t('Notifications')}</legend>
                  <label className="check-label"><input type="checkbox" checked={profileForm.preferences.emailNotifications} onChange={(event) => setProfileForm({ ...profileForm, preferences: { ...profileForm.preferences, emailNotifications: event.target.checked } })} /> {t('Email notifications')}</label>
                  <label className="check-label"><input type="checkbox" checked={profileForm.preferences.orderUpdates} onChange={(event) => setProfileForm({ ...profileForm, preferences: { ...profileForm.preferences, orderUpdates: event.target.checked } })} /> {t('Order updates')}</label>
                  <label className="check-label"><input type="checkbox" checked={profileForm.preferences.marketing} onChange={(event) => setProfileForm({ ...profileForm, preferences: { ...profileForm.preferences, marketing: event.target.checked } })} /> {t('Offers and marketing emails')}</label>
                </fieldset>
                <button className="button button-yellow" type="submit" disabled={savingProfile}>{savingProfile ? t('Saving…') : t('Save admin profile')}</button>
              </form>
              <section className="admin-panel">
                <h2>{t('Account')}</h2>
                <div className="account-details">
                  <p>{t('Email')}: <strong>{user?.email}</strong></p>
                  <p>{t('Display name')}: <strong>{displayName}</strong></p>
                  <p>{t('Account type:')} <strong>{t('Administrator')}</strong></p>
                </div>
                <div className="panel-actions">
                  <button className="button button-outline" type="button" onClick={() => setAdminTab('users')}>{t('Manage users')}</button>
                  <button className="button button-outline" type="button" onClick={signOut}>{t('Sign out')}</button>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </main>
)
}
