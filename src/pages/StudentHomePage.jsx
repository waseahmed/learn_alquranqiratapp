import { Link } from 'react-router-dom'
import Header from '../components/Layout/Header'
import { useAuth } from '../contexts/AuthContext'
import { useStudentSession } from '../contexts/StudentSessionContext'

export default function StudentHomePage() {
  const { displayName } = useAuth()
  const { student } = useStudentSession()
  const name = student?.fullName || displayName || 'Student'

  return (
    <section className="guide student-home">
      <span className="home-orb home-orb--a" aria-hidden />
      <span className="home-orb home-orb--b" aria-hidden />
      <span className="home-orb home-orb--c" aria-hidden />
      <Header title="Welcome" subtitle="Choose where to go" />

      <div className="student-home-stage">
        <div className="student-home-hello">
          <span className="student-home-photo-wrap">
            {student?.photoUrl ? (
              <img src={student.photoUrl} alt="" className="student-home-photo" />
            ) : (
              <span className="student-home-photo student-home-photo--empty" aria-hidden>
                {name.slice(0, 1).toUpperCase()}
              </span>
            )}
          </span>
          <p className="student-home-salaam">Assalamu Alaikum</p>
          <h2 className="student-home-name">{name}</h2>
          <span className="student-home-rule" aria-hidden />
          <p className="student-home-prompt">What would you like to do today?</p>
        </div>

        <div className="student-home-cards">
          <Link to="/my-progress" className="student-home-card student-home-card--progress">
            <span className="student-home-icon" aria-hidden>
              📈
            </span>
            <strong>My Progress</strong>
            <span className="student-home-desc">
              See your Taraweeh plan, daily mentor scores and how you are improving.
            </span>
            <span className="student-home-go" aria-hidden>
              Open →
            </span>
          </Link>
          <Link to="/practice" className="student-home-card student-home-card--learn">
            <span className="student-home-icon" aria-hidden>
              📖
            </span>
            <strong>Learn &amp; Practise Quran</strong>
            <span className="student-home-desc">
              Listen to the Qari, imitate each ayah and record your recitation.
            </span>
            <span className="student-home-go" aria-hidden>
              Start →
            </span>
          </Link>
        </div>
      </div>
    </section>
  )
}
