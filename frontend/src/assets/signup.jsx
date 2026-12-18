export default function SignUp({
  t,
  siteName,
  name,
  setName,
  phone,
  setPhone,
  email,
  setEmail,
  password,
  setPassword,
  submitAuth,
  setAuthMode,
}) {
  return (
    <main className="page-content auth-page">
      <form className="auth-card" onSubmit={submitAuth}>
        <span className="eyebrow">{t('WELCOME TO')} {siteName.toUpperCase()}</span>
        <h1>{t('Create your account')}</h1>
        <p>{t('Save your details for a smoother checkout. We use your phone number to contact you about your orders and payment. You will land on your dashboard right after.')}</p>
        <label className="field-label">{t('Full name')}<input type="text" autoComplete="name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder={t('Your name')} /></label>
        <label className="field-label">{t('Phone number')}<input required type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+250 7XX XXX XXX" /></label>
        <label className="field-label">{t('Email address')}<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label className="field-label">{t('Password')}<input required type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <button className="button button-yellow full-width" type="submit">{t('Create account')}</button>
        <p className="auth-switch">{t('Already have an account?')} <button className="text-button" type="button" onClick={() => setAuthMode('signin')}>{t('Sign in')}</button></p>
      </form>
    </main>
  )
}