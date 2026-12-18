export default function UserDashboard({ t, orders, orderStatusFilter, orderSearch, setOrderSearch, setOrderStatusFilter, unread, dashTab, setDashTab, profileForm, setProfileForm, user, displayName, siteName, formatDate, cartCount, myTotalSpent, money, signOut, setView, expandedOrderId, setExpandedOrderId, orderCurrency, messages, saveProfile, savingProfile, readProductImage, setError, loadOrders, editingOrderId, setEditingOrderId, deliveryForm, setDeliveryForm, saveOrderDelivery, updatingOrderId, reorderOrder, cancelOrder, renderChatThread, loadMessages, renderAppearancePanel, passwordForm, setPasswordForm, changePassword, changingPassword, isAdmin }) {
  const awaitingPayment = orders.filter((order) => order.status === 'Awaiting payment').length
  const orderStatuses = ['All', ...new Set(orders.map((order) => order.status).filter(Boolean))]
  const filteredOrders = orders.filter((order) => {
    const matchesStatus = orderStatusFilter === 'All' || order.status === orderStatusFilter
    const haystack = `${order.id} ${order.status} ${order.customer?.name || ''} ${order.customer?.address || ''} ${(order.items || []).map((item) => item.name).join(' ')}`.toLowerCase()
    return matchesStatus && (!orderSearch.trim() || haystack.includes(orderSearch.trim().toLowerCase()))
  })
  const navItems = [
    { id: 'overview', label: t('Dashboard'), icon: '▦' },
    { id: 'profile', label: t('My profile'), icon: '◎' },
    { id: 'orders', label: t('My orders'), icon: '▤', badge: awaitingPayment || '' },
    { id: 'chat', label: t('Support chat'), icon: '✉', badge: unread || '' },
    { id: 'settings', label: t('Settings'), icon: '⚙' },
  ]
  const tabTitles = {
    overview: [ t('Dashboard'), t('Everything about your account at a glance.')],
    profile: [ t('My profile'), t('profile subtitle')],
    orders: [ t('My orders'), t('track orders subtitle')],
    chat: [ t('Support chat'), t('chat subtitle')],
    settings: [ t('Settings'), t('settings subtitle')],
  }
  const [tabTitle, tabSubtitle] = tabTitles[dashTab] || tabTitles.overview
  const lastMessage = messages[messages.length - 1]

  return (
    <main className="page-content dashboard-page">
      <div className="dashboard-layout">
        <aside className="dashboard-sidebar" aria-label="Your account">
          <div className="sidebar-profile">
            {profileForm.avatar
              ? <img className="avatar-preview" src={profileForm.avatar} alt="Your profile" />
              : <span className="avatar-placeholder" aria-hidden="true">{(displayName || '?').charAt(0).toUpperCase()}</span>}
            <div className="sidebar-profile-info">
              <strong>{displayName}</strong>
              <span>{user?.email}</span>
              <small>{t('Member since')} {formatDate(user?.createdAt)}</small>
              {profileForm.phone && <small>{profileForm.phone}</small>}
              {profileForm.address && <small className="sidebar-address">{profileForm.address}</small>}
            </div>
          </div>
          <nav className="sidebar-nav" aria-label="Dashboard sections">
            {navItems.map((item) => (
              <button type="button" key={item.id} className={dashTab === item.id ? 'sidebar-link selected' : 'sidebar-link'} onClick={() => setDashTab(item.id)}>
                <span className="sidebar-link-icon" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
                {!!item.badge && <span className="sidebar-badge">{item.badge}</span>}
              </button>
            ))}
            <button type="button" className="sidebar-link" onClick={() => setView('cart')}>
              <span className="sidebar-link-icon" aria-hidden="true">♧</span>
              <span>{t('My cart')}</span>
              {!!cartCount && <span className="sidebar-badge">{cartCount}</span>}
            </button>
            <button type="button" className="sidebar-link" onClick={() => setView('home')}>
              <span className="sidebar-link-icon" aria-hidden="true">→</span>
              <span>{t('Continue shopping')}</span>
            </button>
          </nav>
          <div className="sidebar-account">
            <p><span>{t('Total spent')}</span><strong>{money(myTotalSpent)}</strong></p>
            <p><span>{t('My orders')}</span><strong>{orders.length}</strong></p>
            <button className="button button-outline full-width" type="button" onClick={signOut}>{t('Sign out')}</button>
          </div>
        </aside>

        <div className="dashboard-main">
          <div className="section-heading">
            <div><span className="eyebrow">{t('Account').toUpperCase()}</span><h1>{tabTitle}</h1><p className="dashboard-email">{tabSubtitle}</p></div>
          </div>

          {dashTab === 'overview' && (
            <>
              <section className="admin-stats" aria-label="Your overview">
                <article className="admin-stat"><span>{t('My orders')}</span><strong>{orders.length}</strong></article>
                <article className="admin-stat"><span>{t('Awaiting payment')}</span><strong>{awaitingPayment}</strong></article>
                <article className="admin-stat"><span>{t('Total spent')}</span><strong>{money(myTotalSpent)}</strong></article>
                <article className="admin-stat"><span>{t('Cart items')}</span><strong>{cartCount}</strong></article>
              </section>
              {unread > 0 && <button className="dashboard-alert" type="button" onClick={() => setDashTab('chat')}>{t('You have')} {unread} {t('unread chat messages from support. Open chat →')}</button>}
              <div className="dashboard-grid">
                <section className="admin-panel">
                  <div className="admin-panel-heading"><div><h2>{t('Recent orders')}</h2></div><button className="text-button" type="button" onClick={() => setDashTab('orders')}>{t('Manage orders')}</button></div>
                  {orders.length ? orders.slice(0, 3).map((order) => (
                    <button className="mini-row" type="button" key={order.id} onClick={() => { setDashTab('orders'); setExpandedOrderId(order.id) }} aria-label={`Manage order ${order.id}`}><span><strong>{order.id}</strong><small>{formatDate(order.createdAt)}</small></span><span className={`status-chip status-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{t(order.status)}</span><strong>{money(order.total, orderCurrency(order))}</strong></button>
                  )) : <p>No orders yet. <button className="text-button" type="button" onClick={() => setView('home')}>{t('Start shopping')}</button></p>}
                </section>
                <section className="admin-panel">
                  <h2>{t('Need a hand?')}</h2>
                  {lastMessage
                    ? <p>{t('Latest message:')} “{lastMessage.text}”<br /><small>{formatDate(lastMessage.createdAt)}</small></p>
                    : <p>{t('Questions about an order or delivery? Message us any time and we will reply here.')}</p>}
                  <button className="button button-yellow" type="button" onClick={() => setDashTab('chat')}>{t('Chat with support')}{unread ? ` (${unread} new)` : ''}</button>
                </section>
              </div>
            </>
          )}

          {dashTab === 'profile' && (
            <form className="admin-panel settings-form" onSubmit={saveProfile}>
              <div className="admin-panel-heading"><div><h2>{t('Profile details')}</h2><p>{t('profile details text')}</p></div></div>
              <div className="settings-avatar-row">
                {profileForm.avatar
                  ? <img className="avatar-preview large" src={profileForm.avatar} alt="Your profile" />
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
                  <small>{t('avatar note')}</small>
                </div>
              </div>
              <label className="field-label">{t('Display name')}<input value={profileForm.displayName} maxLength={80} onChange={(event) => setProfileForm({ ...profileForm, displayName: event.target.value })} /></label>
              <label className="field-label">{t('Phone')}<input value={profileForm.phone} maxLength={30} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} placeholder="+250 ..." /></label>
              <label className="field-label">{t('Delivery address')}<textarea rows="3" maxLength={500} value={profileForm.address} onChange={(event) => setProfileForm({ ...profileForm, address: event.target.value })} /></label>
              <label className="field-label">{t('Bio')}<textarea rows="3" maxLength={500} value={profileForm.bio} onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })} /></label>
              <div className="panel-actions">
                <button className="button button-yellow" type="submit" disabled={savingProfile}>{savingProfile ? t('Saving…') : t('Save profile')}</button>
                <button className="button button-outline" type="button" onClick={() => setDashTab('settings')}>{t('Notification settings')}</button>
              </div>
            </form>
          )}

          {dashTab === 'orders' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('My orders')}</h2><p>{orders.length} order{orders.length === 1 ? '' : 's'} · {awaitingPayment} awaiting payment. Expand an order to update its delivery details, reorder or cancel it.</p></div><button className="button button-outline" type="button" onClick={loadOrders}>{t('Refresh orders')}</button></div>
              {orders.length ? (
                <>
                  <div className="order-controls">
                    <input aria-label={t('Search orders')} placeholder={t('Search by order number, product or status…')} value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} />
                    <div className="category-list order-status-list" aria-label="Filter orders by status">
                      {orderStatuses.map((status) => (
                        <button type="button" key={status} className={orderStatusFilter === status ? 'category-chip selected' : 'category-chip'} onClick={() => setOrderStatusFilter(status)}>{status}</button>
                      ))}
                    </div>
                  </div>
                  {filteredOrders.length ? filteredOrders.map((order) => {
                    const expanded = expandedOrderId === order.id
                    const editing = editingOrderId === order.id
                    const canManage = order.status === 'Awaiting payment'
                    const busy = updatingOrderId === order.id
                    return (
                      <article className="my-order" key={order.id}>
                        <div className="my-order-head">
                          <span><strong>{order.id}</strong><small>{formatDate(order.createdAt)}</small></span>
                          <span className={`status-chip status-${order.status.toLowerCase().replace(/\s+/g, '-')}`}>{t(order.status)}</span>
                          <strong>{money(order.total, orderCurrency(order))}</strong>
                        </div>
                        <p className="my-order-item"><span>{t('Delivery to')}</span><strong>{order.customer?.name} · {order.customer?.address}</strong></p>
                        {expanded && (
                          <>
                            {order.items?.map((item) => <p className="my-order-item" key={item.id}><span>{item.name} × {item.quantity}</span><strong>{money(item.price * item.quantity, orderCurrency(order))}</strong></p>)}
                            {editing ? (
                              <form className="order-delivery-form" onSubmit={(event) => saveOrderDelivery(event, order)}>
                                <label className="field-label">{t('Full name')}<input required maxLength={120} value={deliveryForm.name} onChange={(event) => setDeliveryForm({ ...deliveryForm, name: event.target.value })} /></label>
                                <label className="field-label">{t('Delivery address')}<textarea required rows="3" maxLength={500} value={deliveryForm.address} onChange={(event) => setDeliveryForm({ ...deliveryForm, address: event.target.value })} /></label>
                                <div className="panel-actions">
                                  <button className="button button-yellow" type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save delivery details')}</button>
                                  <button className="button button-outline" type="button" onClick={() => setEditingOrderId(null)}>{t('Cancel edit')}</button>
                                </div>
                              </form>
                            ) : (
                              <div className="order-actions">
                                {canManage && <button className="button button-outline" type="button" onClick={() => { setEditingOrderId(order.id); setDeliveryForm({ name: order.customer?.name || '', address: order.customer?.address || '' }) }}>{t('Edit delivery details')}</button>}
                                <button className="button button-outline" type="button" onClick={() => reorderOrder(order)}>{t('Reorder items')}</button>
                                {canManage && <button className="button button-danger-outline" type="button" disabled={busy} onClick={() => cancelOrder(order)}>{busy ? t('Cancelling…') : t('Cancel order')}</button>}
                                {!canManage && order.status !== 'Cancelled' && <button className="text-button" type="button" onClick={() => setDashTab('chat')}>{t('Need to change this order? Chat with support')}</button>}
                                {order.status === 'Cancelled' && <span className="order-cancelled-note">This order was cancelled. Use “Reorder items” to add its products to your cart again.</span>}
                              </div>
                            )}
                          </>
                        )}
                        <button className="text-button order-toggle" type="button" onClick={() => { setExpandedOrderId(expanded ? null : order.id); if (expanded) setEditingOrderId(null) }}>{expanded ? t('Hide details ↑') : t('View details & manage ↓')}</button>
                      </article>
                    )
                  }) : <p className="empty-inline">{t('No orders match your search. Try another term or status.')}</p>}
                </>
              ) : <div className="empty-state"><h2>{t('No orders yet')}</h2><p>{t('orders empty text')}</p><button className="button button-yellow" type="button" onClick={() => setView('home')}>{t('Continue shopping')}</button></div>}
            </section>
          )}

          {dashTab === 'chat' && (
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>{t('Support chat')}</h2><p>{`Chat with the ${siteName} team. New replies appear here automatically every few seconds.`}</p></div><button className="button button-outline" type="button" onClick={loadMessages}>{t('Refresh chat')}</button></div>
              {renderChatThread('Support')}
            </section>
          )}

          {dashTab === 'settings' && (
            <>
              {renderAppearancePanel()}
              <form className="admin-panel settings-form" onSubmit={saveProfile}>
                <div className="admin-panel-heading"><div><h2>{t('Notification settings')}</h2><p>{t('notifications text')}</p></div></div>
                <fieldset className="preferences-fieldset">
                  <legend>{t('Notifications')}</legend>
                  <label className="check-label"><input type="checkbox" checked={profileForm.preferences.emailNotifications} onChange={(event) => setProfileForm({ ...profileForm, preferences: { ...profileForm.preferences, emailNotifications: event.target.checked } })} /> {t('Email notifications')}</label>
                  <label className="check-label"><input type="checkbox" checked={profileForm.preferences.orderUpdates} onChange={(event) => setProfileForm({ ...profileForm, preferences: { ...profileForm.preferences, orderUpdates: event.target.checked } })} /> {t('Order updates')}</label>
                  <label className="check-label"><input type="checkbox" checked={profileForm.preferences.marketing} onChange={(event) => setProfileForm({ ...profileForm, preferences: { ...profileForm.preferences, marketing: event.target.checked } })} /> {t('Offers and marketing emails')}</label>
                </fieldset>
                <button className="button button-yellow" type="submit" disabled={savingProfile}>{savingProfile ? t('Saving…') : t('Save notification settings')}</button>
              </form>
              {!isAdmin && (
                <form className="admin-panel settings-form" onSubmit={changePassword}>
                  <h2>{t('Change password')}</h2>
                  <label className="field-label">{t('Current password')}<input required type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} /></label>
                  <label className="field-label">{t('New password')}<input required type="password" autoComplete="new-password" minLength={8} value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} /></label>
                  <label className="field-label">{t('Confirm new password')}<input required type="password" autoComplete="new-password" minLength={8} value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })} /></label>
                  <button className="button button-yellow" type="submit" disabled={changingPassword}>{changingPassword ? 'Changing…' : t('Change password')}</button>
                </form>
              )}
              <section className="admin-panel">
                <h2>{t('Account')}</h2>
                <div className="account-details">
                  <p>{t('Email')}: <strong>{user?.email}</strong></p>
                  <p>{t('Display name')}: <strong>{displayName}</strong></p>
                  <p>{t('Member since')} {formatDate(user?.createdAt)}</p>
                  <p>{t('Account type:')} <strong>{t('Customer')}</strong></p>
                  <p>{t('Orders')}: <strong>{orders.length}</strong> · {t('Total spent')}: <strong>{money(myTotalSpent)}</strong></p>
                </div>
                <div className="panel-actions">
                  <button className="button button-outline" type="button" onClick={() => setDashTab('profile')}>{t('View my profile')}</button>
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
