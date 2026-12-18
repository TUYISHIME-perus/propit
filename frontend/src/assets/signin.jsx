export default function SignIn({
  t,
  siteName,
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
        <h1>{t('Sign in')}</h1>
        <p>{t('Sign in to continue to your dashboard.')}</p>
        <label className="field-label">{t('Email address')}<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label className="field-label">{t('Password')}<input required type="password" autoComplete="current-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        <button className="button button-yellow full-width" type="submit">{t('Sign in')}</button>
        <p className="auth-switch">{t('New to the shop?')} <button className="text-button" type="button" onClick={() => setAuthMode('signup')}>{t('Create an account')}</button></p>
      </form>
    </main>
  )
}