import { Link } from 'react-router-dom'
import Header from '../components/Layout/Header'
import { useAuth } from '../contexts/AuthContext'
import { useStudentSession } from '../contexts/StudentSessionContext'

export default function StudentHomePage() {
  const { displayName } = useAuth()
  const { student } = useStudentSession()
  const name = student?.fullName || displayName || 'Student'

  return (
    <section className="guide sh">
      <Header title="Welcome" subtitle="Choose where to go" />

      <div className="sh-hero">
        <div className="sh-hero-text">
          <span className="sh-photo-wrap">
            {student?.photoUrl ? (
              <img src={student.photoUrl} alt="" className="sh-photo" />
            ) : (
              <span className="sh-photo sh-photo--empty" aria-hidden>
                {name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </span>
          <div className="sh-greeting">
            <p className="sh-salaam">Assalamu Alaikum</p>
            <h2 className="sh-name">{name}</h2>
            <span className="sh-rule" aria-hidden />
            <p className="sh-prompt">What would you like to do today?</p>
          </div>
        </div>
        <img
          className="sh-logo"
          src={`${import.meta.env.BASE_URL}aqqa-primary-gold.png`}
          alt="Al Quran Qirat Academy for Excellence"
        />
      </div>

      <div className="sh-cards">
        <Link to="/my-progress" className="sh-card">
          <span className="sh-icon sh-icon--green" aria-hidden>
            📈
          </span>
          <span className="sh-card-body">
            <strong>My Progress</strong>
            <span>See your Taraweeh plan, daily mentor scores and how you are improving.</span>
          </span>
          <span className="sh-arrow" aria-hidden>
            →
          </span>
        </Link>
        <Link to="/practice" className="sh-card">
          <span className="sh-icon sh-icon--gold" aria-hidden>
            📖
          </span>
          <span className="sh-card-body">
            <strong>Learn &amp; Practise Quran</strong>
            <span>Listen to the Qari, imitate each ayah and record your recitation.</span>
          </span>
          <span className="sh-arrow" aria-hidden>
            →
          </span>
        </Link>
        <Link to="/my-corrections" className="sh-card">
          <span className="sh-icon sh-icon--green" aria-hidden>
            ✍️
          </span>
          <span className="sh-card-body">
            <strong>My Corrections</strong>
            <span>See the huruf and tajweed notes your mentor marked for you.</span>
          </span>
          <span className="sh-arrow" aria-hidden>
            →
          </span>
        </Link>
        <Link to="/profile" className="sh-card">
          <span className="sh-icon sh-icon--gold" aria-hidden>
            👤
          </span>
          <span className="sh-card-body">
            <strong>My Profile</strong>
            <span>See your details and set your qaris, bookmarks and practice preferences.</span>
          </span>
          <span className="sh-arrow" aria-hidden>
            →
          </span>
        </Link>
      </div>
    </section>
  )
}
