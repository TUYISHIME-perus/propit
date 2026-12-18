import { useEffect, useMemo, useRef, useState } from 'react'
import { AGENT_INTENTS, LANGUAGES, agentReply, getAgentAnswer, translate as translateText } from './i18n'
import coral from './assets/coral.svg'
import mug from './assets/mug.svg'
import hoodie from './assets/hoodie.svg'
import shell from './assets/shell.svg'
import jeans from './assets/jeans.svg'
import lamp from './assets/lamp.svg'
import ManagerPage from './manager'
import { uploadVideoFile } from './mediaUpload'
import './styles.css'

const productArt = [coral, mug, hoodie, shell, jeans, lamp]
const money = (amount, currency = 'USD') => {
  const value = Number(amount || 0)
  return currency === 'RWF'
    ? `${Math.round(value).toLocaleString()} RWF`
    : `$${value.toFixed(2)}`
}
const maxImageSize = 3 * 1024 * 1024
const authStorageKey = 'ocean-stack-auth-token'
const cartStorageKey = 'ocean-stack-cart'

function readStoredCart() {
  const empty = { cart: [], selectedIds: [] }
  try {
    const parsed = JSON.parse(window.localStorage.getItem(cartStorageKey) || '{}')
    const byId = new Map()
    for (const item of Array.isArray(parsed.cart) ? parsed.cart : []) {
      const id = Number(item?.id)
      const quantity = Math.min(10, Math.max(1, Number(item?.quantity) || 1))
      if (Number.isInteger(id) && id > 0) byId.set(id, { id, quantity })
    }
    const cart = [...byId.values()]
    const cartIds = new Set(cart.map((item) => item.id))
    const selectedIds = Array.isArray(parsed.selectedIds)
      ? [...new Set(parsed.selectedIds.map(Number).filter((id) => cartIds.has(id)))]
      : cart.map((item) => item.id)
    return { cart, selectedIds }
  } catch {
    return empty
  }
}

function getStoredToken() {
  try {
    return window.localStorage.getItem(authStorageKey) || ''
  } catch {
    return ''
  }
}

function readProductImage(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Choose a JPG, PNG, or WebP image.'))
  }
  if (file.size > maxImageSize) {
    return Promise.reject(new Error('Product images must be 3 MB or smaller.'))
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('The image could not be read. Please try another file.'))
    reader.readAsDataURL(file)
  })
}

function readImageFile(file, allowedTypes, message) {
  if (!allowedTypes.includes(file.type)) {
    return Promise.reject(new Error(message))
  }
  if (file.size > maxImageSize) {
    return Promise.reject(new Error('Images must be 3 MB or smaller.'))
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('The image could not be read. Please try another file.'))
    reader.readAsDataURL(file)
  })
}

function readLogoImage(file) {
  return readImageFile(
    file,
    ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'],
    'Choose a JPG, PNG, WebP, or SVG logo image.',
  )
}

const formatBytes = (bytes) => {
  const size = Number(bytes || 0)
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const formatDate = (value) => {
  if (!value) return 'â€”'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'â€”' : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
const isHexColor = (value) => /^#[0-9a-fA-F]{6}$/.test(value || '')
const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join('') || '?'

async function api(path, options = {}, token) {
  const response = await fetch(`/api${path}`, {
    ...options,
    cache: 'no-store',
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

function App() {
  const [store, setStore] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [view, setView] = useState('home')
  const [authMode, setAuthMode] = useState('signin')
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(getStoredToken)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [lang, setLang] = useState(() => {
    try {
      const saved = window.localStorage.getItem('ocean-stack-lang')
      return LANGUAGES.some((item) => item.code === saved) ? saved : 'en'
    } catch {
      return 'en'
    }
  })
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('ocean-stack-theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const [agentOpen, setAgentOpen] = useState(false)
  const [agentMessages, setAgentMessages] = useState([])
  const [agentInput, setAgentInput] = useState('')
  const [cart, setCart] = useState(() => readStoredCart().cart)
  const [selectedCartIds, setSelectedCartIds] = useState(() => readStoredCart().selectedIds)
  const [checkoutIds, setCheckoutIds] = useState(null)
  const [pendingView, setPendingView] = useState('')
  const [customer, setCustomer] = useState({ name: '', address: '' })
  const [placedOrder, setPlacedOrder] = useState(null)
  const [orders, setOrders] = useState([])
  const [saving, setSaving] = useState(false)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [name, setName] = useState('')
  const [dashTab, setDashTab] = useState('overview')
  const [profileForm, setProfileForm] = useState({ displayName: '', phone: '', address: '', bio: '', avatar: null, preferences: { emailNotifications: true, orderUpdates: true, marketing: false } })
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [messages, setMessages] = useState([])
  const [conversations, setConversations] = useState([])
  const [unread, setUnread] = useState(0)
  const [chatInput, setChatInput] = useState('')
  const [chatPeer, setChatPeer] = useState('')
  const [sendingChat, setSendingChat] = useState(false)
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('All')
  const [expandedOrderId, setExpandedOrderId] = useState(null)
  const [editingOrderId, setEditingOrderId] = useState(null)
  const [deliveryForm, setDeliveryForm] = useState({ name: '', address: '' })
  const [updatingOrderId, setUpdatingOrderId] = useState('')
  const [adminTab, setAdminTab] = useState('overview')
  const [adminUsers, setAdminUsers] = useState([])
  const [userSearch, setUserSearch] = useState('')
  const [uploadList, setUploadList] = useState([])
  const [viewedUpload, setViewedUpload] = useState(null)
  const [viewedProductImage, setViewedProductImage] = useState(null)
  const [uploadBusy, setUploadBusy] = useState(false)
  const [deletingUploadId, setDeletingUploadId] = useState('')
  const [adminOrderSearch, setAdminOrderSearch] = useState('')
  const [adminOrderStatus, setAdminOrderStatus] = useState('All')
  const [expandedAdminOrderId, setExpandedAdminOrderId] = useState(null)
  const [confirmingOrderId, setConfirmingOrderId] = useState('')
  const [deletingAllOrders, setDeletingAllOrders] = useState(false)
  const [openMenuId, setOpenMenuId] = useState('')
  const [editingMessageId, setEditingMessageId] = useState('')
  const [editMessageText, setEditMessageText] = useState('')
  const [replyingTo, setReplyingTo] = useState(null)
  const [actingMessageId, setActingMessageId] = useState('')
  const [homePhotoIndex, setHomePhotoIndex] = useState(0)
  const [agentEnabled] = useState(() => new URLSearchParams(window.location.search).has('agent'))
  const [addingHomePhoto, setAddingHomePhoto] = useState(false)
  const [photoDragActive, setPhotoDragActive] = useState(false)
  const [uploadingPhotos, setUploadingPhotos] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const savedStoreRef = useRef(null)

  const loadStore = async () => {
    try {
      const updated = await api('/data')
      setStore(updated)
      savedStoreRef.current = updated
      return updated
    } catch (cause) {
      setError(cause.message)
    }
  }

  useEffect(() => {
    loadStore().finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const name = store?.siteName?.trim()
    if (name) document.title = `${name} | The Everyday Shop`
    const logo = store?.logo
    if (!logo) return
    let link = document.querySelector("link[rel='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = logo
    // Display the logo in a circle in the browser tab: crop it into a round favicon.
    try {
      const img = new Image()
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          const size = 128
          canvas.width = size
          canvas.height = size
          const ctx = canvas.getContext('2d')
          ctx.beginPath()
          ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2)
          ctx.closePath()
          ctx.clip()
          const side = Math.min(img.naturalWidth || size, img.naturalHeight || size)
          const sx = ((img.naturalWidth || size) - side) / 2
          const sy = ((img.naturalHeight || size) - side) / 2
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size)
          link.href = canvas.toDataURL('image/png')
        } catch {
          link.href = logo
        }
      }
      img.src = logo
    } catch {
      link.href = logo
    }
  }, [store?.logo, store?.siteName])

  useEffect(() => {
    const count = store?.homePhotos?.length || 0
    if (count < 2) return undefined

    const timer = window.setInterval(() => {
      setHomePhotoIndex((current) => (current + 1) % count)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [store?.homePhotos?.length])

  useEffect(() => {
    if (!viewedProductImage) return undefined
    const handleViewerKeys = (event) => {
      if (event.key === 'Escape') {
        setViewedProductImage(null)
      } else if (event.key === 'ArrowRight' && viewedProductImage.items.length > 1) {
        setViewedProductImage((current) => ({
          ...current,
          activeIndex: (current.activeIndex + 1) % current.items.length,
        }))
      } else if (event.key === 'ArrowLeft' && viewedProductImage.items.length > 1) {
        setViewedProductImage((current) => ({
          ...current,
          activeIndex: (current.activeIndex - 1 + current.items.length) % current.items.length,
        }))
      }
    }
    window.addEventListener('keydown', handleViewerKeys)
    return () => window.removeEventListener('keydown', handleViewerKeys)
  }, [viewedProductImage])

  useEffect(() => {
    try {
      window.localStorage.setItem('ocean-stack-lang', lang)
    } catch {
      // Language still applies for this session.
    }
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    try {
      window.localStorage.setItem('ocean-stack-theme', theme)
    } catch {
      // Theme still applies for this session.
    }
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    if (!token) return undefined
    let active = true
    api('/session', {}, token)
      .then((result) => {
        if (active) {
          setUser(result.user)
          setView(result.user.isManager ? 'manager' : result.user.isAdmin ? 'admin' : 'dashboard')
        }
      })
      .catch(() => {
        if (!active) return
        setToken('')
        setUser(null)
        setNotice('Your session expired. Please sign in again.')
        try {
          window.localStorage.removeItem(authStorageKey)
        } catch {
          setNotice('Your session expired. Please sign in again. This browser could not clear the saved session.')
        }
      })
    return () => { active = false }
  }, [token])

  useEffect(() => {
    if (!user) return
    setProfileForm({
      displayName: user.displayName || '',
      phone: user.phone || '',
      address: user.address || '',
      bio: user.bio || '',
      avatar: user.avatar || null,
      preferences: { emailNotifications: true, orderUpdates: true, marketing: false, ...(user.preferences || {}) },
    })
  }, [user])

  useEffect(() => {
    try {
      window.localStorage.setItem(cartStorageKey, JSON.stringify({ cart, selectedIds: selectedCartIds }))
    } catch {
      // The cart still works in memory when storage is unavailable.
    }
  }, [cart, selectedCartIds])

  useEffect(() => {
    setSelectedCartIds((current) => {
      const next = current.filter((id) => cart.some((item) => item.id === id))
      return next.length === current.length ? current : next
    })
  }, [cart])

  useEffect(() => {
    if (view === 'checkout' && user && !customer.name && !customer.address && (user.displayName || user.address)) {
      setCustomer({ name: user.displayName || '', address: user.address || '' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, user])

  const products = store?.products || []
  const visibleTeam = (store?.team || []).filter((member) => member.visible !== false)
  const categories = useMemo(
    () => ['All', ...new Set(products.map((product) => product.category).filter(Boolean))],
    [products],
  )
  const visibleProducts = useMemo(() => products.filter((product) => {
    const matchesSearch = `${product.name} ${product.category}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (category === 'All' || product.category === category)
  }), [products, search, category])
  const cartItems = cart.map((item) => ({
    ...item,
    product: products.find((product) => product.id === item.id),
  })).filter((item) => item.product)
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const selectedCartItems = cartItems.filter((item) => selectedCartIds.includes(item.product.id))
  const selectedCount = selectedCartItems.reduce((sum, item) => sum + item.quantity, 0)
  const selectedSubtotal = selectedCartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const checkoutCartItems = checkoutIds ? cartItems.filter((item) => checkoutIds.includes(item.product.id)) : cartItems
  const checkoutCount = checkoutCartItems.reduce((sum, item) => sum + item.quantity, 0)
  const checkoutSubtotal = checkoutCartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0)
  const itemsCurrency = (items) => items.map((item) => item.product?.currency || store?.defaultCurrency || 'USD')[0] || 'USD'
  const summaryCurrency = itemsCurrency(selectedCartItems.length ? selectedCartItems : cartItems)
  const checkoutCurrency = itemsCurrency(checkoutCartItems)
  const isAdmin = user?.isAdmin === true
  const isManager = user?.isManager === true
  const canManager = isAdmin || isManager
  const pendingOrders = orders.filter((order) => order.status === 'Awaiting payment')
  const totalSales = orders.reduce((total, order) => total + Number(order.total || 0), 0)
  const inStockCount = products.filter((product) => product.inStock).length
  const myTotalSpent = orders.filter((order) => order.status !== 'Cancelled').reduce((total, order) => total + Number(order.total || 0), 0)
  const displayName = user?.displayName || user?.email?.split('@')[0] || ''
  const siteName = store?.siteName?.trim() || 'Ocean Stack'
  const t = (key, vars) => translateText(lang, key, vars)
  const homePhotos = store?.homePhotos || []
  const videos = store?.videos || []
  const productCurrency = (product) => product?.currency || store?.defaultCurrency || 'USD'
  const orderCurrency = (order) => order?.currency || store?.defaultCurrency || 'USD'
  const chatThread = isAdmin
    ? messages.filter((message) => message.from === chatPeer || message.to === chatPeer)
    : messages

  useEffect(() => {
    if (isAdmin && view === 'admin') {
      loadOrders()
      loadMessages()
      loadUsers()
      loadUploads()
    }
    if (user && !isAdmin && view === 'dashboard') {
      loadOrders()
      loadMessages()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, user, view])

  useEffect(() => {
    if (!isAdmin || view !== 'admin') return
    if (adminTab === 'users') loadUsers()
    if (adminTab === 'uploads' || adminTab === 'photos') loadUploads()
    if (adminTab === 'orders') loadOrders()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminTab, isAdmin, view])

  useEffect(() => {
    if (!user) return undefined
    const chatting = (view === 'dashboard' && dashTab === 'chat') || (isAdmin && view === 'admin')
    if (!chatting) return undefined
    const timer = window.setInterval(() => { loadMessages() }, 5000)
    return () => window.clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, view, dashTab, isAdmin])

  useEffect(() => {
    if (isAdmin || isManager) return undefined
    let active = true
    const refresh = () => {
      if (!active || document.visibilityState !== 'visible') return
      loadStore()
    }
    const timer = window.setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin])

  useEffect(() => {
    if (!user || !messages.length) return
    if (view === 'dashboard' && dashTab === 'chat' && !isAdmin) markMessagesRead()
    if (isAdmin && view === 'admin' && chatPeer) markMessagesRead(chatPeer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, view, dashTab, user, isAdmin, chatPeer])

  const setProduct = (id, patch) => setStore((current) => ({
    ...current,
    products: current.products.map((product) => product.id === id ? { ...product, ...patch } : product),
  }))

  const addToCart = (product, quantity = 1) => {
    if (!product.inStock) return
    const currentQuantity = cart.find((item) => item.id === product.id)?.quantity || 0
    if (currentQuantity + quantity > 10) {
      setError('You can add up to 10 of each product.')
      return
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id)
      return existing
        ? current.map((item) => item.id === product.id ? { ...item, quantity: Math.min(10, item.quantity + quantity) } : item)
        : [...current, { id: product.id, quantity }]
    })
    setSelectedCartIds((current) => (current.includes(product.id) ? current : [...current, product.id]))
    setError('')
  }

  const buyNow = (product) => {
    if (!product.inStock) return
    if (!cart.some((item) => item.id === product.id)) {
      setCart((current) => [...current, { id: product.id, quantity: 1 }])
    }
    setSelectedCartIds((current) => (current.includes(product.id) ? current : [...current, product.id]))
    setCheckoutIds([product.id])
    setError('')
    if (user) {
      setView('checkout')
    } else {
      openAuth('signin', 'checkout')
    }
  }

  const changeQuantity = (id, quantity) => {
    setCart((current) => quantity < 1
      ? current.filter((item) => item.id !== id)
      : current.map((item) => item.id === id ? { ...item, quantity } : item))
  }

  const toggleCartSelection = (id, checked) => {
    setSelectedCartIds((current) => (checked
      ? (current.includes(id) ? current : [...current, id])
      : current.filter((item) => item !== id)))
  }

  const toggleSelectAllCart = (checked) => {
    setSelectedCartIds(checked ? cartItems.map((item) => item.product.id) : [])
  }

  const startCheckout = (ids) => {
    setCheckoutIds(ids)
    setError('')
    if (user) {
      setView('checkout')
    } else {
      openAuth('signin', 'checkout')
    }
  }

  const openAuth = (mode, nextView = 'home') => {
    setAuthMode(mode)
    setPendingView(nextView)
    setView(`auth:${nextView}`)
    setError('')
  }

  const submitAuth = async (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (authMode === 'signup') {
      const trimmedPhone = phone.trim()
      const digits = trimmedPhone.replace(/\D/g, '')
      if (!trimmedPhone || digits.length < 7 || digits.length > 15 || !/^[+0-9()\-\s]+$/.test(trimmedPhone)) {
        setError('Please provide a valid phone number (7 to 15 digits; +, spaces and dashes are allowed).')
        return
      }
    }
    try {
      const result = await api(authMode === 'signup' ? '/signup' : '/signin', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(authMode === 'signup' ? { phone: phone.trim(), ...(name.trim() ? { name: name.trim() } : {}) } : {}),
        }),
      })
      let sessionNotice = ''
      try {
        window.localStorage.setItem(authStorageKey, result.token)
      } catch {
        sessionNotice = 'Your sign-in succeeded, but this browser could not save the session.'
      }
      setToken(result.token)
      setUser(result.user)
      setPassword('')
      setPhone('')
      setName('')
      setDashTab('overview')
      if (pendingView === 'checkout' && !result.user.isAdmin && !result.user.isManager) {
        setView('checkout')
        setNotice(sessionNotice || 'You are signed in. Review your items below — everything selected is paid together in one checkout.')
      } else {
        setView(result.user.isManager ? 'manager' : result.user.isAdmin ? 'admin' : 'dashboard')
        setNotice(sessionNotice || (authMode === 'signup'
          ? 'Your account was created. Welcome to your dashboard.'
          : result.user.isManager ? 'You are now signed in to the manager panel.' : result.user.isAdmin ? 'You are now signed in to the admin dashboard.' : 'You are now signed in. Welcome to your dashboard.'))
      }
      setPendingView('')
    } catch (cause) {
      setError(cause.message)
    }
  }

  const saveStore = async () => {
    setSaving(true)
    setError('')
    try {
      const updated = await api('/data', { method: 'PUT', body: JSON.stringify(store) }, token)
      setStore(updated)
      savedStoreRef.current = updated
      setNotice('Store changes saved and are now visible to visitors.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSaving(false)
    }
  }

  const refreshStore = async () => {
    if (isAdmin && view === 'admin' && JSON.stringify(store) !== JSON.stringify(savedStoreRef.current)) {
      setNotice(t('Save your changes before refreshing.'))
      return
    }
    await loadStore()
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

  const readTeamPhoto = (file) => readImageFile(file, ['image/jpeg', 'image/png', 'image/webp'], 'Choose a JPG, PNG, or WebP photo.')

  const checkout = async (event) => {
    event.preventDefault()
    if (placingOrder) return
    if (!checkoutCartItems.length) {
      setError('Your cart is empty. Add something before checking out.')
      return
    }
    setPlacingOrder(true)
    setError('')
    try {
      const purchasedIds = checkoutCartItems.map((item) => item.product.id)
      const result = await api('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: checkoutCartItems.map(({ product, quantity }) => ({ id: product.id, quantity })),
          customer,
        }),
      }, token)
      setPlacedOrder(result)
      setCart((current) => current.filter((item) => !purchasedIds.includes(item.id)))
      setSelectedCartIds((current) => current.filter((id) => !purchasedIds.includes(id)))
      setCheckoutIds(null)
      setView('confirmation')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setPlacingOrder(false)
    }
  }

  const loadOrders = async () => {
    setError('')
    try {
      setOrders(await api('/orders', {}, token))
    } catch (cause) {
      setError(cause.message)
    }
  }

  const loadMessages = async () => {
    try {
      const result = await api('/messages', {}, token)
      setMessages(result.messages || [])
      setConversations(result.conversations || [])
      setUnread(result.unread || 0)
      if (result.conversations?.length) {
        setChatPeer((current) => current || result.conversations.find((item) => item.unread > 0)?.email || result.conversations[0].email)
      }
    } catch {
      // Chat refresh is non-blocking; the panel shows its empty state until a retry succeeds.
    }
  }

  const markMessagesRead = async (peer) => {
    try {
      const result = await api('/messages/read', { method: 'POST', body: JSON.stringify(peer ? { peer } : {}) }, token)
      setUnread(result.unread || 0)
      setConversations((current) => current.map((item) => item.email === peer ? { ...item, unread: 0 } : item))
    } catch {
      // Non-blocking: unread badge will be corrected on the next refresh.
    }
  }

  const sendChat = async (event) => {
    event.preventDefault()
    const text = chatInput.trim()
    if (!text || sendingChat) return
    if (isAdmin && !chatPeer) {
      setError('Choose a customer conversation first.')
      return
    }
    setSendingChat(true)
    try {
      const result = await api('/messages', {
        method: 'POST',
        body: JSON.stringify({
          text,
          ...(isAdmin ? { recipientEmail: chatPeer } : {}),
          ...(replyingTo ? { replyToId: replyingTo.id } : {}),
        }),
      }, token)
      setMessages((current) => [...current, result.message])
      setChatInput('')
      setReplyingTo(null)
      setError('')
      loadMessages()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSendingChat(false)
    }
  }

  const loadUsers = async () => {
    try {
      const result = await api('/users', {}, token)
      setAdminUsers(result.users || [])
    } catch {
      // The Users panel shows its empty state until a refresh succeeds.
    }
  }

  const loadUploads = async () => {
    try {
      const result = await api('/uploads', {}, token)
      setUploadList(Array.isArray(result) ? result : result.uploads || [])
    } catch {
      // The Uploads panel shows its empty state until a refresh succeeds.
    }
  }

  const handleUploadFile = async (event) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setUploadBusy(true)
    setError('')
    try {
      if (file.type.startsWith('video/')) {
        const dataUrl = await readVideoFile(file)
        const result = await api('/uploads', {
          method: 'POST',
          body: JSON.stringify({ name: file.name, type: file.type, dataUrl }),
        }, token)
        setUploadList((current) => [result, ...current])
        setViewedUpload(result)
        setNotice(`Video "${result.name}" was uploaded. It is visible to every customer and shown on the home page.`)
      } else if (file.type.startsWith('image/')) {
        const dataUrl = await readProductImage(file)
        const result = await api('/uploads', {
          method: 'POST',
          body: JSON.stringify({ name: file.name, type: file.type, dataUrl }),
        }, token)
        setUploadList((current) => [result, ...current])
        setViewedUpload(result)
        setNotice(`Photo "${result.name}" was uploaded and is displayed below.`)
      } else {
        if (file.size > 1024 * 1024) {
          setError('Log/text files must be 1 MB or smaller so they can be displayed in the browser.')
          return
        }
        const text = await file.text()
        const result = await api('/uploads', {
          method: 'POST',
          body: JSON.stringify({ name: file.name, type: file.type || 'text/plain', text }),
        }, token)
        setUploadList((current) => [result, ...current])
        setViewedUpload(result)
        setNotice(`File "${result.name}" was uploaded and is displayed below.`)
      }
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUploadBusy(false)
      input.value = ''
    }
  }

  const uploadPhotoFiles = async (files) => {
    const imageFiles = (files || []).filter((file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    if (!imageFiles.length) {
      setError('Choose a JPG, PNG, or WebP photo to upload.')
      return
    }
    setUploadingPhotos(true)
    setError('')
    const uploaded = []
    try {
      for (const file of imageFiles) {
        const dataUrl = await readProductImage(file)
        const result = await api('/uploads', {
          method: 'POST',
          body: JSON.stringify({ name: file.name, type: file.type, dataUrl }),
        }, token)
        uploaded.push(result)
      }
      if (uploaded.length) {
        setUploadList((current) => [...uploaded, ...current])
        setViewedUpload(uploaded[0])
        setNotice(uploaded.length === 1
          ? `Photo "${uploaded[0].name}" was uploaded. It is shown below and also listed in Uploads & logs.`
          : `${uploaded.length} photos were uploaded. They are shown below and also listed in Uploads & logs.`)
      }
    } catch (cause) {
      if (uploaded.length) {
        setUploadList((current) => [...uploaded, ...current])
        setViewedUpload(uploaded[0])
      }
      setError(cause.message)
    } finally {
      setUploadingPhotos(false)
    }
  }

  const persistHomePhotos = async (nextPhotos) => {
    try {
      const result = await api('/data/home-photos', { method: 'PUT', body: JSON.stringify({ homePhotos: nextPhotos }) }, token)
      return result.homePhotos || nextPhotos
    } catch {
      const updated = await api('/data', { method: 'PUT', body: JSON.stringify({ ...(store || {}), homePhotos: nextPhotos }) }, token)
      return updated.homePhotos || nextPhotos
    }
  }

  const addHomePhotos = async (files) => {
    if (!files?.length) return
    setAddingHomePhoto(true)
    setError('')
    try {
      const added = []
      for (const file of files) added.push(await readProductImage(file))
      const currentPhotos = store?.homePhotos || []
      const room = Math.max(0, 12 - currentPhotos.length)
      if (!room) {
        setError('You can display up to 12 home photos. Delete one first.')
        return
      }
      const nextPhotos = [...currentPhotos, ...added.slice(0, room)]
      setStore((current) => ({ ...current, homePhotos: nextPhotos }))
      const savedPhotos = await persistHomePhotos(nextPhotos)
      setStore((current) => ({ ...current, homePhotos: savedPhotos }))
      setNotice(added.length > room
        ? `Saved ${room} home photo${room === 1 ? '' : 's'} — extra photos were skipped because only 12 can be displayed. ${savedPhotos.length} home photo${savedPhotos.length === 1 ? '' : 's'} now shown on the home page.`
        : `Saved ${added.length} home photo${added.length === 1 ? '' : 's'}. ${savedPhotos.length} home photo${savedPhotos.length === 1 ? '' : 's'} now shown on the home page — add more any time.`)
    } catch (cause) {
      setError(`Home photos could not be saved on the server: ${cause.message} Make sure the backend is running (restart it if needed), then try again.`)
    } finally {
      setAddingHomePhoto(false)
    }
  }

  const deleteHomePhoto = async (index) => {
    const nextPhotos = (store?.homePhotos || []).filter((item, itemIndex) => itemIndex !== index)
    setError('')
    setStore((current) => ({ ...current, homePhotos: nextPhotos }))
    try {
      const savedPhotos = await persistHomePhotos(nextPhotos)
      setStore((current) => ({ ...current, homePhotos: savedPhotos }))
      setNotice('Home photo deleted and saved. The home page is updated.')
    } catch (cause) {
      setError(`Home photo could not be deleted on the server: ${cause.message} Make sure the backend is running (restart it if needed), then try again.`)
    }
  }

  const saveVideos = async (nextVideos) => {
  setError('')
  try {
    const result = await api('/data/videos', { method: 'PUT', body: JSON.stringify({ videos: nextVideos }) }, token)
    setStore((current) => ({ ...current, videos: result.videos || nextVideos }))
    return result.videos || nextVideos
  } catch (cause) {
    setError(cause.message)
    return null
  }
}

const uploadVideo = async (file) => {
  if (!file) return
  setUploadingVideo(true)
  try {
    const result = await uploadVideoFile(file, token)
    const next = result.videos && result.videos.length ? result.videos : [result.upload?.url, ...(store?.videos || [])].filter(Boolean)
    setStore((current) => ({ ...current, videos: next.slice(-6) }))
    setNotice(`Video "${file.name}" was uploaded. It is visible to every customer and shown on the home page.`)
  } catch (cause) {
    setError(cause.message)
  } finally {
    setUploadingVideo(false)
  }
}

const deleteVideo = async (index) => {
  if (!window.confirm('Remove this video from the home page?')) return
  const next = (store?.videos || []).filter((item, itemIndex) => itemIndex !== index)
  const saved = await saveVideos(next)
  if (saved) setNotice('Video removed from the home page.')
}

const viewUpload = async (upload) => {
    setError('')
    try {
      const result = await api(`/uploads/${upload.id}`, {}, token)
      setViewedUpload(result)
    } catch (cause) {
      setError(cause.message)
    }
  }

  const deleteUpload = async (upload) => {
    if (!window.confirm(`Delete "${upload.name}"? It will no longer be displayed.`)) return
    setDeletingUploadId(upload.id)
    setError('')
    try {
      await api(`/uploads/${upload.id}`, { method: 'DELETE' }, token)
      setUploadList((current) => current.filter((item) => item.id !== upload.id))
      setViewedUpload((current) => (current?.id === upload.id ? null : current))
      setNotice(`"${upload.name}" was deleted.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setDeletingUploadId('')
    }
  }

  const updateOrderStatus = async (order, status) => {
    setUpdatingOrderId(order.id)
    setError('')
    try {
      const result = await api(`/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, token)
      setOrders((current) => current.map((item) => item.id === order.id ? result.order : item))
      setNotice(`Order ${order.id} is now ${status}.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUpdatingOrderId('')
    }
  }

  const confirmPayment = async (order) => {
    if (!window.confirm(`Confirm payment received for order ${order.id} (${money(order.total, orderCurrency(order))})? The order will be marked as Paid.`)) return
    setConfirmingOrderId(order.id)
    setError('')
    try {
      const result = await api(`/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'Paid' }) }, token)
      setOrders((current) => current.map((item) => item.id === order.id ? result.order : item))
      setNotice(`Payment confirmed for order ${order.id}. It is now marked as Paid.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setConfirmingOrderId('')
    }
  }

  const deleteOrderAdmin = async (order) => {
    if (!window.confirm(`Delete order ${order.id}? This permanently removes the order and cannot be undone.`)) return
    setUpdatingOrderId(order.id)
    setError('')
    try {
      await api(`/orders/${order.id}`, { method: 'DELETE' }, token)
      setOrders((current) => current.filter((item) => item.id !== order.id))
      setExpandedAdminOrderId((current) => (current === order.id ? null : current))
      setNotice(`Order ${order.id} was deleted.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUpdatingOrderId('')
    }
  }

  const deleteAllOrders = async () => {
    if (!orders.length || deletingAllOrders) return
    if (!window.confirm(t('Delete ALL {count} orders? This permanently removes every order and cannot be undone.', { count: orders.length }))) return
    setDeletingAllOrders(true)
    setError('')
    const remaining = []
    for (const order of [...orders]) {
      try {
        await api(`/orders/${order.id}`, { method: 'DELETE' }, token)
      } catch {
        remaining.push(order)
      }
    }
    setOrders(remaining)
    setExpandedAdminOrderId(null)
    setDeletingAllOrders(false)
    if (remaining.length) {
      setError(t('{count} orders could not be deleted. Use Refresh orders to try again.', { count: remaining.length }))
    } else {
      setNotice(t('All orders deleted.'))
    }
  }

  const toggleUserDisabled = async (account) => {
    setUpdatingOrderId(account.email)
    setError('')
    try {
      const result = await api(`/users/${encodeURIComponent(account.email)}`, {
        method: 'PATCH',
        body: JSON.stringify({ disabled: !account.disabled }),
      }, token)
      setAdminUsers((current) => current.map((item) => item.email === account.email ? result.user : item))
      setNotice(result.user.disabled ? `User ${account.email} was disabled and signed out.` : `User ${account.email} was enabled.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUpdatingOrderId('')
    }
  }

  const deleteUserAdmin = async (account) => {
    if (!window.confirm(`Delete user ${account.email}? Their account, orders, messages and uploads will be permanently removed. This cannot be undone.`)) return
    setUpdatingOrderId(account.email)
    setError('')
    try {
      await api(`/users/${encodeURIComponent(account.email)}`, { method: 'DELETE' }, token)
      setAdminUsers((current) => current.filter((item) => item.email !== account.email))
      setOrders((current) => current.filter((item) => item.email !== account.email))
      setConversations((current) => current.filter((item) => item.email !== account.email))
      setMessages((current) => current.filter((item) => item.from !== account.email && item.to !== account.email))
      if (chatPeer === account.email) setChatPeer('')
      setNotice(`User ${account.email} was deleted.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUpdatingOrderId('')
    }
  }

  const replyToMessage = (message) => {
    setReplyingTo(message)
    setOpenMenuId('')
    setEditingMessageId('')
    window.setTimeout(() => document.getElementById('chat-input')?.focus(), 50)
  }

  const forwardMessage = async (message) => {
    setOpenMenuId('')
    setActingMessageId(message.id)
    setError('')
    try {
      const result = await api(`/messages/${message.id}/forward`, { method: 'POST', body: JSON.stringify({}) }, token)
      setMessages((current) => [...current, result.message])
      setNotice('Message forwarded.')
      loadMessages()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setActingMessageId('')
    }
  }

  const deleteChatMessage = async (message) => {
    setOpenMenuId('')
    if (!window.confirm('Delete this message for everyone?')) return
    setActingMessageId(message.id)
    setError('')
    try {
      await api(`/messages/${message.id}`, { method: 'DELETE' }, token)
      setMessages((current) => current.filter((item) => item.id !== message.id))
      if (replyingTo?.id === message.id) setReplyingTo(null)
      if (editingMessageId === message.id) setEditingMessageId('')
      setNotice('Message deleted.')
      loadMessages()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setActingMessageId('')
    }
  }

  const startEditMessage = (message) => {
    setEditingMessageId(message.id)
    setEditMessageText(message.text)
    setOpenMenuId('')
    setReplyingTo(null)
  }

  const saveEditMessage = async (event, message) => {
    event.preventDefault()
    const text = editMessageText.trim()
    if (!text) {
      setError('Write a message before saving.')
      return
    }
    setActingMessageId(message.id)
    setError('')
    try {
      const result = await api(`/messages/${message.id}`, { method: 'PATCH', body: JSON.stringify({ text }) }, token)
      setMessages((current) => current.map((item) => item.id === message.id ? result.message : item))
      setEditingMessageId('')
      setNotice('Message edited.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setActingMessageId('')
    }
  }

  const setFooterBlock = (id, patch) => setStore((current) => ({
    ...current,
    footer: (current.footer || []).map((block) => block.id === id ? { ...block, ...patch } : block),
  }))

  const agentVars = () => ({ payPhone: store?.payPhone || '', siteName })

  const askAgent = (question, topic) => {
    const text = String(question ?? agentInput).trim()
    if (!text) return
    const reply = topic
      ? { topic, lang, text: getAgentAnswer(topic, lang, agentVars()) }
      : agentReply(text, lang, agentVars())
    setAgentMessages((current) => [...current, { from: 'me', text }, { from: 'agent', text: reply.text }])
    setAgentInput('')
  }

  const toggleAgent = () => {
    if (!agentOpen && !agentMessages.length) {
      setAgentMessages([{ from: 'agent', text: getAgentAnswer('greeting', lang, agentVars()) }])
    }
    setAgentOpen(!agentOpen)
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setSavingProfile(true)
    setError('')
    try {
      const result = await api('/profile', { method: 'PUT', body: JSON.stringify(profileForm) }, token)
      setUser(result.user)
      setNotice('Your details were saved.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setSavingProfile(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError('Your new passwords do not match.')
      return
    }
    setChangingPassword(true)
    setError('')
    try {
      await api('/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword }),
      }, token)
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setNotice('Your password was changed.')
    } catch (cause) {
      setError(cause.message)
    } finally {
      setChangingPassword(false)
    }
  }

  const signOut = () => {
    api('/session', { method: 'DELETE' }, token).catch((cause) => setError(cause.message))
    try {
      window.localStorage.removeItem(authStorageKey)
    } catch {
      setError('Could not clear the saved sign-in from this browser.')
    }
    setToken('')
    setUser(null)
    setMessages([]); setConversations([]); setUnread(0); setChatPeer(''); setChatInput(''); setOrders([])
    setAdminUsers([]); setUploadList([]); setViewedUpload(null); setReplyingTo(null); setOpenMenuId(''); setEditingMessageId(''); setAdminTab('overview')
    setCart([])
    setExpandedOrderId(null); setEditingOrderId(null)
    setView('home')
  }

  const reorderOrder = (order) => {
    const skipped = (order.items || [])
      .filter((item) => {
        const product = products.find((candidate) => candidate.id === item.id)
        return !product || !product.inStock
      })
      .map((item) => item.name)
    setCart((current) => {
      const next = current.map((item) => ({ ...item }))
      for (const item of order.items || []) {
        const product = products.find((candidate) => candidate.id === item.id)
        if (!product || !product.inStock) continue
        const existing = next.find((entry) => entry.id === product.id)
        if (existing) existing.quantity = Math.min(10, existing.quantity + item.quantity)
        else next.push({ id: product.id, quantity: Math.min(10, item.quantity) })
      }
      return next
    })
    const reorderedIds = (order.items || [])
      .filter((item) => !skipped.includes(item.name))
      .map((item) => item.id)
    setSelectedCartIds((current) => [...new Set([...current, ...reorderedIds])])
    setError('')
    setNotice(skipped.length
      ? `Items from order ${order.id} were added to your cart. ${skipped.join(', ')} ${skipped.length === 1 ? 'is' : 'are'} no longer available.`
      : `Items from order ${order.id} were added to your cart.`)
    setView('cart')
  }

  const cancelOrder = async (order) => {
    if (!window.confirm(`Cancel order ${order.id}? This cannot be undone.`)) return
    setUpdatingOrderId(order.id)
    setError('')
    try {
      const result = await api(`/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'Cancelled' }) }, token)
      setOrders((current) => current.map((item) => item.id === order.id ? result.order : item))
      setNotice(`Order ${order.id} was cancelled.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUpdatingOrderId('')
    }
  }

  const saveOrderDelivery = async (event, order) => {
    event.preventDefault()
    setUpdatingOrderId(order.id)
    setError('')
    try {
      const result = await api(`/orders/${order.id}`, { method: 'PATCH', body: JSON.stringify({ customer: deliveryForm }) }, token)
      setOrders((current) => current.map((item) => item.id === order.id ? result.order : item))
      setEditingOrderId(null)
      setNotice(`Delivery details for order ${order.id} were updated.`)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setUpdatingOrderId('')
    }
  }

  const openProductImage = (product, index) => {
    const isShoe = (item) => /\b(?:shoe|shoes|footwear|sneaker|sneakers)\b/i.test(`${item.category || ''} ${item.name || ''}`)
    const galleryProducts = isShoe(product) ? products.filter(isShoe) : [product]
    const gallery = galleryProducts.map((item) => {
      const productIndex = products.findIndex((candidate) => candidate.id === item.id)
      return {
        src: item.image || productArt[(productIndex < 0 ? index : productIndex) % productArt.length],
        name: item.name,
      }
    })
    setViewedProductImage({
      items: gallery,
      activeIndex: Math.max(0, galleryProducts.findIndex((item) => item.id === product.id)),
    })
  }

  const renderProduct = (product, index) => (
    <article className="product-card" key={product.id}>
      <button className="product-image" type="button" onClick={() => openProductImage(product, index)} aria-label={`View ${product.name} image`}>
        <img className="product-image-photo" src={product.image || productArt[index % productArt.length]} alt="" aria-hidden="true" />
      </button>
      <div className="product-info">
        <span className="product-category">{product.category}</span>
        <h3>{product.name}</h3>
        {product.description && <p className="product-description">{product.description}</p>}
        {product.color && <span className="product-color" aria-label={`Product color: ${product.color}`}><span className="color-swatch" style={{ backgroundColor: product.color }} aria-hidden="true" /></span>}
        <p className="product-price">{money(product.price, productCurrency(product))}</p>
        <p className={product.inStock ? 'stock' : 'stock unavailable'}>
          {product.inStock ? t('In stock') : t('Out of stock')}
        </p>
        <button className="button button-yellow" type="button" disabled={!product.inStock} onClick={() => addToCart(product)}>
          {t('Add to cart')}
        </button>
        <button className="button button-outline buy-now-button" type="button" disabled={!product.inStock} onClick={() => buyNow(product)}>
          {t('Buy this item now')}
        </button>
      </div>
    </article>
  )

  const renderCatalog = () => (
    <>
      <section className={homePhotos.length ? 'hero hero-with-photos' : 'hero'} style={{ position: 'relative', minHeight: '500px', display: 'flex', alignItems: 'center', padding: '0 40px', overflow: 'hidden', width: '100%' }}>
        {homePhotos.length ? (
          <div className="hero-background">
            <div className="hero-slider" role="region" aria-label={t('Featured photos')} aria-roledescription="carousel" style={{ overflow: 'hidden', position: 'relative', width: '100%', height: '100%' }}>
              <div className="hero-slider-track" style={{
                display: 'flex',
                transform: `translate3d(${-((homePhotoIndex % homePhotos.length + homePhotos.length) % homePhotos.length) * 100}%, 0, 0)`,
                transition: 'transform 600ms cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                height: '100%'
              }}>
                {homePhotos.map((photo, index) => (
                  <div className="hero-slide" key={`${photo}-${index}`} style={{ width: '100%', flexShrink: 0, height: '100%' }}>
                    <img className="hero-slide-backdrop" src={photo} alt="" aria-hidden="true" loading="eager" />
                    <img className="hero-slide-photo" src={photo} alt={`Featured photo ${index + 1}`} loading="eager" />
                  </div>
                ))}
              </div>
              {homePhotos.length > 1 && (
                <>
                  <button className="hero-slider-arrow hero-slider-prev" type="button" aria-label={t('Previous photo')} onClick={() => setHomePhotoIndex((current) => (current - 1 + homePhotos.length) % homePhotos.length)} style={{ position: 'absolute', top: '50%', left: '20px', transform: 'translateY(-50%)', zIndex: 10, background: 'rgba(255,255,255,0.9)', border: 'none', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
                  </button>
                  <button className="hero-slider-arrow hero-slider-next" type="button" aria-label={t('Next photo')} onClick={() => setHomePhotoIndex((current) => (current + 1) % homePhotos.length)} style={{ position: 'absolute', top: '50%', right: '20px', transform: 'translateY(-50%)', zIndex: 10, background: 'rgba(255,255,255,0.9)', border: 'none', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
                  </button>
                </>
              )}
              {homePhotos.length > 1 && (
                <div className="hero-dots" role="tablist" aria-label={t('Photo navigation')} style={{ position: 'absolute', bottom: '24px', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: '8px', zIndex: 10 }}>
                  {homePhotos.map((photo, index) => (
                    <button type="button"
                            key={index}
                            role="tab"
                            aria-selected={index === homePhotoIndex % homePhotos.length}
                            aria-label={`${t('Show photo')} ${index + 1}`}
                            className={index === homePhotoIndex % homePhotos.length ? 'hero-dot selected' : 'hero-dot'}
                            onClick={() => setHomePhotoIndex(index)}
                            style={{ width: '10px', height: '10px', borderRadius: '50%', border: 'none', background: index === homePhotoIndex % homePhotos.length ? '#fff' : 'rgba(255,255,255,0.6)', cursor: 'pointer', transition: 'background 0.2s' }} />
                  ))}
                </div>
              )}
            </div>
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 60%)', zIndex: 1 }} />
          </div>
        ) : (
          <div className="hero-art" aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, display: 'flex' }}>
            <img src={hoodie} alt="" style={{ width: '50%', height: '100%', objectFit: 'cover' }} />
            <img src={lamp} alt="" style={{ width: '50%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 60%)', zIndex: 1 }} />
          </div>
        )}
        <div className="hero-copy" style={{ position: 'relative', zIndex: 2, maxWidth: '600px', color: '#fff' }}>
          <span className="eyebrow" style={{ color: '#fff', opacity: 0.9 }}>{t('THE EVERYDAY SHOP')}</span>
          <h1 style={{ fontSize: 'clamp(32px, 5vw, 48px)', lineHeight: 1.1, marginBottom: '16px', color: '#fff' }}>{t('Find something')}<br />{t('you\u2019ll love.')}</h1>
          <p style={{ fontSize: '18px', color: 'rgba(255,255,255,0.9)', marginBottom: '24px' }}>{t('Thoughtful picks for your home, wardrobe, and everyday adventures.')}</p>
          <button type="button" className="button button-yellow" onClick={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}>
            {t('Explore the collection')}
          </button>
        </div>
      </section>
      {videos.length > 0 && (
        <section className="catalog-section home-video-section" aria-label={t('Videos')}>
          <div className="home-video-grid">
            {videos.map((video, index) => (
              <figure className="home-video-card" key={`${index}-${video.length}`}>
                <video controls preload="metadata" src={video} title={`${t('Store video')} ${index + 1}`} />
                <figcaption>{t('Shown to every customer')}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      <section id="catalog" className="catalog-section">
        <div className="section-heading">
          <div><span className="eyebrow">{t('CURATED FOR YOU')}</span><h2>{t('Shop our picks')}</h2></div>
          <span className="result-count">{visibleProducts.length} {t('products')}</span>
        </div>
        <div className="category-list" aria-label="Filter by category">
          {categories.map((item) => (
            <button type="button" key={item} className={category === item ? 'category-chip selected' : 'category-chip'} onClick={() => setCategory(item)}>{item}</button>
          ))}
        </div>
        {visibleProducts.length
          ? <div className="product-grid">{visibleProducts.map((product) => renderProduct(product, products.indexOf(product)))}</div>
          : <p className="empty-state">{t('No products match your search. Try another term.')}</p>}
      </section>
      {visibleTeam.length > 0 && (
        <section className="catalog-section team-section" aria-label={t('Our Team')}>
          <div className="section-heading">
            <div><span className="eyebrow">{t('MEET THE PEOPLE')}</span><h2>{t('Our Team')}</h2></div>
            <span className="result-count">{visibleTeam.length} {t('people')}</span>
          </div>
          <div className="team-grid">
            {visibleTeam.map((member) => (
              <article className="team-card" key={member.id}>
                <div className="team-photo">
                  {member.photo
                    ? <img src={member.photo} alt={member.name} loading="lazy" />
                    : <span className="team-initials" aria-hidden="true">{initials(member.name)}</span>}
                </div>
                <h3>{member.name}</h3>
                {member.role && <p className="team-role">{member.role}</p>}
                {member.bio && <p>{member.bio}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  )

  const renderChatThread = (peerLabel) => (
    <div className="chat-box">
      <div className="chat-messages" aria-live="polite">
        {chatThread.length ? chatThread.map((message) => {
          const mine = message.from === user?.email
          const canEdit = mine || isAdmin
          const canDelete = mine || isAdmin
          const menuOpen = openMenuId === message.id
          const editing = editingMessageId === message.id
          const busy = actingMessageId === message.id
          return (
            <div className={mine ? 'chat-row mine' : 'chat-row'} key={message.id}>
              <div className="chat-bubble-wrap">
                <div className="chat-bubble">
                  {message.forwardedFrom && <p className="forwarded-label">{t('Forwarded')}</p>}
                  {message.replyTo && (
                    <div className="reply-quote">
                      <strong>{message.replyTo.from === user?.email ? 'You' : peerLabel}</strong>
                      <span>{message.replyTo.text}</span>
                    </div>
                  )}
                  {editing ? (
                    <form className="message-edit-form" onSubmit={(event) => saveEditMessage(event, message)}>
                      <textarea aria-label="Edit message" rows="3" maxLength={2000} value={editMessageText} onChange={(event) => setEditMessageText(event.target.value)} />
                      <div className="panel-actions">
                        <button className="button button-yellow button-small" type="submit" disabled={busy || !editMessageText.trim()}>{busy ? t('Saving…') : t('Save edit')}</button>
                        <button className="button button-outline button-small" type="button" onClick={() => setEditingMessageId('')}>{t('Cancel')}</button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p>{message.text}</p>
                      <small>{mine ? 'You' : peerLabel} · {formatDate(message.createdAt)}{message.editedAt ? ` · ${t('edited')}` : ''}</small>
                    </>
                  )}
                </div>
                {!editing && (
                  <div className="message-menu-wrap">
                    <button
                      className="message-menu-button"
                      type="button"
                      aria-label={`Message actions for message from ${mine ? 'you' : peerLabel}`}
                      aria-expanded={menuOpen}
                      onClick={() => setOpenMenuId(menuOpen ? '' : message.id)}
                    >⋮</button>
                    {menuOpen && (
                      <div className="message-menu" role="menu">
                        <button type="button" role="menuitem" onClick={() => replyToMessage(message)}>{t('Reply')}</button>
                        <button type="button" role="menuitem" disabled={busy} onClick={() => forwardMessage(message)}>{busy ? t('Forwarding…') : t('Forward')}</button>
                        {canEdit && <button type="button" role="menuitem" onClick={() => startEditMessage(message)}>{t('Edit')}</button>}
                        {canDelete && <button type="button" role="menuitem" className="message-menu-danger" disabled={busy} onClick={() => deleteChatMessage(message)}>{t('Delete')}</button>}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        }) : (
          <div className="empty-state chat-empty">
            <h2>{t('No messages yet')}</h2>
            <p>{isAdmin ? t('admin chat empty text') : t('customer chat empty text')}</p>
          </div>
        )}
      </div>
      {replyingTo && (
        <div className="reply-bar">
          <div className="reply-bar-text">
            <strong>{t('Replying to')} {replyingTo.from === user?.email ? 'yourself' : peerLabel}</strong>
            <span>{replyingTo.text}</span>
          </div>
          <button className="text-button" type="button" onClick={() => setReplyingTo(null)} aria-label="Cancel reply">{t('Cancel reply ×')}</button>
        </div>
      )}
      <form className="chat-form" onSubmit={sendChat}>
        <input id="chat-input" aria-label={t('Chat message')} value={chatInput} maxLength={2000} onChange={(event) => setChatInput(event.target.value)} placeholder={isAdmin && !chatPeer ? t('Choose a conversation first') : t('Type your message…')} disabled={isAdmin && !chatPeer} />
        <button className="button button-yellow" type="submit" disabled={sendingChat || !chatInput.trim() || (isAdmin && !chatPeer)}>{sendingChat ? t('Sending…') : t('Send')}</button>
      </form>
    </div>
  )

  const renderAppearancePanel = () => (
    <section className="admin-panel">
      <h2>{t('Appearance')}</h2>
      <p>{t('appearance text')}</p>
      <label className="field-label">{t('Language')}
        <select value={lang} onChange={(event) => setLang(event.target.value)}>
          {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.nativeLabel}</option>)}
        </select>
      </label>
      <label className="field-label">{t('Colour mode')}
        <select value={theme} onChange={(event) => setTheme(event.target.value)}>
          <option value="light">{t('Light')}</option>
          <option value="dark">{t('Dark')}</option>
        </select>
      </label>
    </section>
  )

  const renderDashboard = () => {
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

  const renderAdmin = () => {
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

  const renderCart = () => (
    <main className="page-content">
      <div className="section-heading">
        <div><span className="eyebrow">{t('YOUR CART')}</span><h1>{t('Cart')}</h1><p className="dashboard-email">{cartCount} item{cartCount === 1 ? '' : 's'}</p></div>
        <button className="button button-outline" type="button" onClick={() => setView('home')}>{t('Continue shopping')}</button>
      </div>
      {cartItems.length ? (
        <div className="cart-layout">
          <section className="admin-panel">
            <h2>{t('Cart items')}</h2>
            {cartItems.map(({ product, quantity }) => (
              <article className="cart-item" key={product.id}>
                <div className="cart-item-image">
                  {product.image ? <img src={product.image} alt={product.name} /> : <span className="photo-placeholder" aria-hidden="true">▣</span>}
                </div>
                <div className="cart-item-details">
                  <h3>{product.name}</h3>
                  <p className="product-price">{money(product.price, productCurrency(product))}</p>
                  <div className="cart-item-quantity">
                    <label className="field-label">{t('Qty')}
                      <select value={quantity} onChange={(event) => {
                        const newQty = Number(event.target.value)
                        if (newQty < 1) {
                          setCart((current) => current.filter((item) => item.id !== product.id))
                        } else if (newQty <= 10) {
                          setCart((current) => current.map((item) => item.id === product.id ? { ...item, quantity: newQty } : item))
                        }
                      }}>
                        {[1,2,3,4,5,6,7,8,9,10].map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </label>
                    <button className="text-button remove-button" type="button" onClick={() => setCart((current) => current.filter((item) => item.id !== product.id))}>{t('Remove')}</button>
                  </div>
                </div>
                <strong className="cart-item-subtotal">{money(product.price * quantity, productCurrency(product))}</strong>
              </article>
            ))}
          </section>
          <aside className="summary-card">
            <h2>{t('Summary')}</h2>
            <p><span>{t('Subtotal')}</span><strong>{money(subtotal, summaryCurrency)}</strong></p>
            <p><span>{t('Shipping')}</span><strong>{t('Calculated at checkout')}</strong></p>
            <hr />
            <p className="summary-total"><span>{t('Estimated total')}</span><strong>{money(subtotal, summaryCurrency)}</strong></p>
            <button className="button button-yellow full-width" type="button" onClick={() => { setCheckoutIds(null); setView('checkout') }}>{t('Proceed to checkout')}</button>
            <button className="button button-outline full-width" type="button" onClick={() => setView('home')}>{t('Continue shopping')}</button>
          </aside>
        </div>
      ) : (
        <div className="empty-state">
          <h2>{t('Your cart is empty')}</h2>
          <p>{t('Add some products to get started.')}</p>
          <button className="button button-yellow" type="button" onClick={() => setView('home')}>{t('Start shopping')}</button>
        </div>
      )}
    </main>
  )

  const renderContent = () => {
    if (view.startsWith('auth:') || (view === 'dashboard' && !user && !token)) return (
      <main className="page-content auth-page">
        <form className="auth-card" onSubmit={submitAuth}>
          <span className="eyebrow">{t('WELCOME TO')} {siteName.toUpperCase()}</span>
          <h1>{authMode === 'signup' ? t('Create your account') : t('Sign in')}</h1>
          <p>{authMode === 'signup' ? t('Save your details for a smoother checkout. We use your phone number to contact you about your orders and payment. You will land on your dashboard right after.') : t('Sign in to continue to your dashboard.')}</p>
          {authMode === 'signup' && <label className="field-label">{t('Full name')}<input type="text" autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder={t('Your name')} /></label>}
          {authMode === 'signup' && <label className="field-label">{t('Phone number')}<input required type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+250 7XX XXX XXX" /></label>}
          <label className="field-label">{t('Email address')}<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label className="field-label">{t('Password')}<input required type="password" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <button className="button button-yellow full-width" type="submit">{authMode === 'signup' ? t('Create account') : t('Sign in')}</button>
          <p className="auth-switch">{authMode === 'signup' ? t('Already have an account?') : t('New to the shop?')} <button className="text-button" type="button" onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}>{authMode === 'signup' ? t('Sign in') : t('Create an account')}</button></p>
        </form>
      </main>
    )
    if (view === 'cart') return renderCart()
    if (view === 'manager' && canManager) return <ManagerPage token={token} t={t} />
    if (view === 'admin' && isAdmin) return renderAdmin()
    if (view === 'dashboard' && user && !isAdmin && !isManager) return renderDashboard()
    if (view === 'dashboard' && (isAdmin || isManager)) return renderAdmin()
    if (view === 'checkout') return (
      <main className="page-content">
        <div className="section-heading"><div><span className="eyebrow">{t('ONE LAST STEP')}</span><h1>{t('Checkout')}</h1><p className="dashboard-email">{checkoutCount} item{checkoutCount === 1 ? '' : 's'} paid together in a single payment.</p></div></div>
        {checkoutCartItems.length ? (
          <div className="cart-layout">
            <form className="admin-panel checkout-form" onSubmit={checkout}>
              <h2>{t('Delivery details')}</h2>
              <label className="field-label">{t('Full name')}<input required value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} /></label>
              <label className="field-label">{t('Delivery address')}<textarea required rows="3" value={customer.address} onChange={(event) => setCustomer({ ...customer, address: event.target.value })} /></label>
              {!!checkoutIds && checkoutIds.length < cartItems.length && (
                <p className="checkout-together-note">
                  {t('You are buying just this item now — the other {count} carted items stay in your cart.', { count: cartCount - checkoutCount })}{' '}
                  <button className="text-button" type="button" onClick={() => { setCheckoutIds(null); setError('') }}>{t('Buy everything in my cart together instead')}</button>
                </p>
              )}
              <p className="payment-note">{t('All {count} items will be placed as one order. After you place it, pay {total} once to the mobile payment number we show, using your single order reference.', { count: checkoutCount, total: money(checkoutSubtotal, checkoutCurrency) })}</p>
              <button className="button button-yellow" type="submit" disabled={placingOrder || !checkoutCartItems.length}>{placingOrder ? t('Placing order…') : t('Place order & pay together · {total}', { total: money(checkoutSubtotal, checkoutCurrency) })}</button>
              <button className="text-button" type="button" onClick={() => setView('cart')}>← {t('Back to cart')}</button>
            </form>
            <aside className="summary-card"><h2>{t('Your order')} ({checkoutCount} {t('items together')})</h2>{checkoutCartItems.map(({ product, quantity }) => <p key={product.id}><span>{product.name} × {quantity}</span><strong>{money(product.price * quantity, productCurrency(product))}</strong></p>)}<hr /><p className="summary-total"><span>{t('Total to pay (one payment)')}</span><strong>{money(checkoutSubtotal, checkoutCurrency)}</strong></p></aside>
          </div>
        ) : (
          <div className="empty-state"><h2>{t('Nothing to check out')}</h2><p>{t('Your cart is empty, or none of its items are selected. Add or select items, then pay for them together here in one checkout.')}</p><button className="button button-yellow" type="button" onClick={() => setView('cart')}>{t('Go to my cart')}</button></div>
        )}
      </main>
    )
    if (view === 'confirmation' && placedOrder) return (
      <main className="page-content confirmation">
        <span className="success-icon">✓</span><span className="eyebrow">{t('ORDER RECEIVED')}</span><h1>{t('Thank you,')} {placedOrder.order.customer.name}.</h1>
        <p>{t('Your order reference is')} <strong>{placedOrder.order.id}</strong>. {t('Pay')} <strong>{money(placedOrder.order.total)}</strong> {t('once, in a single payment, to the number below, and include your order reference in the payment note.')}</p>
        <div className="payment-number confirmation-items"><span>{t('Items paid together in this order')}</span>{placedOrder.order.items.map((item) => <strong key={item.id}>{item.name} × {item.quantity} — {money(item.price * item.quantity, orderCurrency(placedOrder.order))}</strong>)}<span>{t('Total')}</span><strong>{money(placedOrder.order.total, orderCurrency(placedOrder.order))}</strong></div>
        <div className="payment-number"><span>{t('Mobile payment number')}</span><strong>{placedOrder.payPhone || t('The store has not added a payment number yet.')}</strong></div>
        {!!cartItems.length && <p>{cartCount} {t('other items still saved')}</p>}
        <p>{t('We’ll confirm your order after your payment has been received.')}</p>
        <div className="confirmation-actions">
          <button className="button button-yellow" type="button" onClick={() => setView('home')}>{t('Continue shopping')}</button>
          {!!cartItems.length && <button className="button button-outline" type="button" onClick={() => setView('cart')}>{t('Checkout my remaining cart items')}</button>}
          <button className="button button-outline" type="button" onClick={() => { setDashTab('orders'); setView('dashboard') }}>{t('Go to my orders')}</button>
        </div>
      </main>
    )
    if (view === 'about') return <main className="page-content"><span className="eyebrow">{t('OUR STORY')}</span><h1>{store?.storyTitle?.trim() || 'Good finds, made simple.'}</h1><p className="about-copy">{store?.storyIntro?.trim() || 'A thoughtfully curated shop for everyday essentials and little things that make life better.'}</p><div className="about-grid">{store?.about?.map((item) => <article className="admin-panel" key={item.id}><h2>{item.title}</h2><p>{item.text}</p></article>)}</div></main>
    return <main><div className="benefit-strip"><span>{t('✓ Carefully selected products')}</span><span>{t('✓ Easy, secure checkout')}</span><span>{t('✓ Friendly customer support')}</span></div>{renderCatalog()}</main>
  }

  return (
    <div className={theme === 'dark' ? 'shop theme-dark' : 'shop'}>
      <div className="utility-bar"><span>{t('Thoughtful finds for everyday living')}</span><span>{t('Questions?')} {store?.about?.find((item) => item.title.toLowerCase().includes('contact'))?.text || t('Contact our support team')}</span></div>
      <header className="site-header">
        <button className="brand" type="button" onClick={() => setView('home')}>{store?.logo ? <img className="brand-logo" src={store.logo} alt={`${siteName} logo`} /> : <span className="brand-mark">o</span>}<span>{siteName}<span className="brand-period">.</span><small>{t('THE EVERYDAY SHOP')}</small></span></button>
        <form className="search-bar" onSubmit={(event) => { event.preventDefault(); setView('home'); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }) }}>
          <input aria-label={t('Search products')} placeholder={t('Search products, categories...')} value={search} onChange={(event) => setSearch(event.target.value)} />
          <button aria-label={t('Search')} type="submit">⌕</button>
        </form>
        <div className="header-actions">
          <button className="button button-outline button-small refresh-button" type="button" onClick={() => void refreshStore()}>{t('Refresh')}</button>
          <label className="lang-label">
            <span aria-hidden="true">🌐</span>
            <select aria-label={t('Language')} value={lang} onChange={(event) => setLang(event.target.value)}>
              {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.nativeLabel}</option>)}
            </select>
          </label>
          <button className="theme-toggle" type="button" aria-label={t('Colour mode')} title={t('Colour mode')} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀️' : '🌙'}</button>
          {user ? <button className="account-button" type="button" onClick={() => setView(isAdmin ? 'admin' : isManager ? 'manager' : 'dashboard')}><small>Hello, {displayName || user.email.split('@')[0]}{unread > 0 && !isAdmin ? ` · ${unread} new` : ''}</small><strong>{isAdmin ? t('Admin dashboard') : isManager ? t('Manager panel') : t('My dashboard')}</strong></button>
            : <button className="account-button" type="button" onClick={() => openAuth('signin')}><small>{t('Welcome')}</small><strong>{t('Sign in')}</strong></button>}
          {user && <button className="signout-button" type="button" onClick={() => {
            api('/session', { method: 'DELETE' }, token).catch((cause) => setError(cause.message))
            try {
              window.localStorage.removeItem(authStorageKey)
            } catch {
              setError('Could not clear the saved sign-in from this browser.')
            }
            setToken('')
            setUser(null)
            setMessages([]); setConversations([]); setUnread(0); setChatPeer(''); setChatInput(''); setOrders([])
            setAdminUsers([]); setUploadList([]); setViewedUpload(null); setReplyingTo(null); setOpenMenuId(''); setEditingMessageId(''); setAdminTab('overview')
            setView('home')
          }}>{t('Sign out')}</button>}
          <button className="cart-button" type="button" onClick={() => setView('cart')}><span className="cart-icon">♧<b>{cartCount}</b></span><strong>{t('Cart')}</strong></button>
        </div>
      </header>
      <nav className="main-nav" aria-label="Main navigation">
        <button type="button" className={view === 'home' ? 'nav-active' : ''} onClick={() => setView('home')}>{t('Shop all')}</button>
        <button type="button" onClick={() => { setView('home'); setCategory('Home') }}>{t('Home & living')}</button>
        <button type="button" onClick={() => { setView('home'); setCategory('Apparel') }}>{t('Apparel')}</button>
        <button type="button" onClick={() => setView('about')}>{t('Our story')}</button>
        {user && !isAdmin && !isManager && <button type="button" className={view === 'dashboard' ? 'nav-active' : ''} onClick={() => setView('dashboard')}>{t('My dashboard')}{unread ? ` (${unread})` : ''}</button>}
        {isAdmin && <button type="button" className={view === 'admin' ? 'nav-active' : ''} onClick={() => setView('admin')}>{t('Admin')}</button>}
        {canManager && <button type="button" className={view === 'manager' ? 'nav-active' : ''} onClick={() => setView('manager')}>{t('Manager')}</button>}
        {!user && <button className="mobile-signin" type="button" onClick={() => openAuth('signup')}>{t('Create account')}</button>}
      </nav>
      {error && <div className="error-banner" role="alert"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
      {notice && <div className="success-banner" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
      {loading ? <main className="page-content loading">{t('Loading the shop…')}</main> : renderContent()}
      <footer className="site-footer">
        <div className="footer-top"><div className="footer-box"><button className="brand footer-brand" type="button" onClick={() => setView('home')}>{store?.logo ? <img className="brand-logo" src={store.logo} alt={`${siteName} logo`} /> : <span className="brand-mark">o</span>}<span>{siteName}<span className="brand-period">.</span><small>{t('THE EVERYDAY SHOP')}</small></span></button><p>{t('A little something for every day.')}</p><h3>{t('Need a hand?')}</h3><p>{store?.about?.find((item) => item.title.toLowerCase().includes('contact'))?.text || t('Contact our support team')}</p></div>
          {(store?.footer || []).map((item) => <div className="footer-box" key={item.id}><h3>{item.title}</h3>{item.url ? <p><a href={item.url} {...(item.url.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{item.text}</a></p> : <p>{item.text}</p>}</div>)}
        </div><div className="footer-bottom"><span>© {new Date().getFullYear()} {siteName}</span><span>{t('Made for everyday living.')}</span></div>
      </footer>
      {viewedProductImage && (
        <div className="product-image-viewer" role="dialog" aria-modal="true" aria-label={`${viewedProductImage.items[viewedProductImage.activeIndex].name} image`}>
          <button className="product-image-viewer-backdrop" type="button" onClick={() => setViewedProductImage(null)} aria-label={t('Close image preview')} />
          <button className="product-image-viewer-close" type="button" onClick={() => setViewedProductImage(null)} aria-label={t('Close')}>×</button>
          {viewedProductImage.items.length > 1 && (
            <>
              <button className="product-image-viewer-nav product-image-viewer-prev" type="button" onClick={() => setViewedProductImage((current) => ({ ...current, activeIndex: (current.activeIndex - 1 + current.items.length) % current.items.length }))} aria-label={t('Previous photo')}>‹</button>
              <button className="product-image-viewer-nav product-image-viewer-next" type="button" onClick={() => setViewedProductImage((current) => ({ ...current, activeIndex: (current.activeIndex + 1) % current.items.length }))} aria-label={t('Next photo')}>›</button>
              <span className="product-image-viewer-count">{viewedProductImage.activeIndex + 1} / {viewedProductImage.items.length}</span>
            </>
          )}
          <img src={viewedProductImage.items[viewedProductImage.activeIndex].src} alt={viewedProductImage.items[viewedProductImage.activeIndex].name} />
        </div>
      )}
      {agentEnabled && (
        <div className="agent-widget">
          {agentOpen && (
          <section className="agent-panel" aria-label={t('Support agent')}>
            <div className="agent-panel-head">
              <strong>💬 {t('Support agent')}</strong>
              <button className="text-button" type="button" onClick={toggleAgent} aria-label={t('Close')}>×</button>
            </div>
            <div className="agent-messages" aria-live="polite">
              {agentMessages.map((message, index) => (
                <div className={message.from === 'me' ? 'agent-row mine' : 'agent-row'} key={index}>
                  <p className="agent-bubble">{message.text}</p>
                </div>
              ))}
            </div>
            <div className="agent-quick">
              {AGENT_INTENTS.filter((intent) => ['payment', 'delivery', 'tracking', 'returns', 'account', 'contact'].includes(intent.id)).map((intent) => (
                <button type="button" key={intent.id} className="agent-chip" onClick={() => askAgent(intent.quick[lang] || intent.quick.en, intent.id)}>{intent.quick[lang] || intent.quick.en}</button>
              ))}
            </div>
            <form className="agent-form" onSubmit={(event) => { event.preventDefault(); askAgent() }}>
              <input aria-label={t('Ask a question…')} value={agentInput} maxLength={500} onChange={(event) => setAgentInput(event.target.value)} placeholder={t('Ask a question…')} />
              <button className="button button-yellow" type="submit" disabled={!agentInput.trim()}>{t('Send')}</button>
            </form>
          </section>
        )}
        <button className="agent-toggle" type="button" onClick={toggleAgent} aria-expanded={agentOpen}>💬 {t('Support agent')}</button>
        </div>
      )}
    </div>
  )
}

export default App



