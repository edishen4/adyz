import { useEffect } from 'react'
import { ArrowUpRight, Check, Instagram, Music2 } from 'lucide-react'
import { aboutContent } from '../data/about'
import Card from '../components/ui/Card'

export default function AboutScreen() {
  useEffect(() => {
    const items = document.querySelectorAll('.about-page .reveal')
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'))
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12 },
    )
    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  const { hero, transformation, priority, strength, mindset, formula, philosophy, name, role, socials } = aboutContent

  return (
    <div className="about-page">
      <section className="about-hero reveal">
        <img className="about-hero__photo" src={hero.image} alt={name} />
        <div className="about-hero__content">
          <span className="about-label">АВТОР ПРИЛОЖЕНИЯ</span>
          <h2>{hero.title}</h2>
          <h3>{name}</h3>
          <span className="about-hero__role">{role.toUpperCase()}</span>
          <p>{hero.description}</p>
        </div>
      </section>

      <section className="about-section reveal">
        <div className="about-section__head">
          <span className="about-label">01 / МОЙ ПУТЬ К ИДЕАЛЬНОЙ ФОРМЕ</span>
          <h2>{transformation.title}</h2>
        </div>
        <div className="transform-photos">
          <figure className="transform-photo">
            <img src={transformation.before} alt="Начало пути" />
            <figcaption><small>НАЧАЛО</small><b>{transformation.start}</b></figcaption>
          </figure>
          <figure className="transform-photo">
            <img src={transformation.after} alt="Текущая форма" />
            <figcaption><small>СЕЙЧАС</small><b>{transformation.current}</b></figcaption>
          </figure>
        </div>
        <div className="transform-stats">
          <div><b>{transformation.start}</b><small>было</small></div>
          <div><b>{transformation.current}</b><small>стало</small></div>
          <div className="transform-stats__diff"><b>{transformation.difference}</b><small>разница</small></div>
        </div>
      </section>

      <section className="about-section reveal">
        <Card className="priority-card">
          <span className="about-label">{priority.title}</span>
          <p>{priority.text}</p>
        </Card>
      </section>

      <section className="about-section reveal">
        <div className="about-section__head">
          <span className="about-label">02 / РЕЗУЛЬТАТЫ</span>
          <h2>STRENGTH PROGRESS</h2>
        </div>
        <div className="strength-list">
          {strength.map((item) => (
            <article key={item.id} className="strength-block">
              <img src={item.image} alt={item.name} />
              <div className="strength-block__body">
                <h3>{item.name}</h3>
                <p className="strength-block__numbers">
                  <span>{item.from}</span>
                  <i>→</i>
                  <strong>{item.to}</strong>
                  <em>{item.unit}</em>
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="about-section reveal">
        <div className="about-section__head">
          <span className="about-label">03 / ПОДХОД ТРЕНЕРА</span>
          <h2>MINDSET</h2>
        </div>
        <div className="mindset-list">
          {mindset.map((item, index) => (
            <div key={item.word} className="mindset-row">
              <span className="mindset-row__index">0{index + 1}</span>
              <div>
                <h3>{item.word}</h3>
                <p>{item.note}</p>
              </div>
              <span className="mindset-row__line" />
            </div>
          ))}
        </div>
      </section>

      <section className="about-section reveal">
        <div className="about-section__head">
          <span className="about-label">{formula.title}</span>
          <h2>КАК ЭТО СЧИТАЕТСЯ</h2>
        </div>
        <div className="formula-list">
          {formula.steps.map((step, index) => (
            <div key={step} className="formula-row"><span>0{index + 1}</span><p>{step}</p></div>
          ))}
        </div>
      </section>

      <section className="about-philosophy reveal">
        <span className="about-label">04 / ФИЛОСОФИЯ ТРЕНЕРА</span>
        <h2>{philosophy.headline.map((line) => <span key={line}>{line}</span>)}</h2>
        <p>{philosophy.description}</p>
        <ArrowUpRight size={26} />

        <div className="why-list">
          {philosophy.whyMe.map((item) => (
            <div key={item} className="why-row"><Check size={15} /><span>{item}</span></div>
          ))}
        </div>

        <div className="author-socials">
          {socials.map((social) => (
            <a key={social.id} href={social.url} target="_blank" rel="noreferrer" className={`social-btn social-btn--${social.id}`}>
              <span className="social-btn__icon">{social.id === 'instagram' ? <Instagram size={20} /> : <Music2 size={20} />}</span>
              <span className="social-btn__label">{social.handle}</span>
              <ArrowUpRight size={15} className="social-btn__arrow" />
            </a>
          ))}
        </div>
      </section>
    </div>
  )
}
