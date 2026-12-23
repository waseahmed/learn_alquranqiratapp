import { Link, useOutletContext } from 'react-router-dom'
import Header from '../components/Layout/Header'
import { useAuth } from '../contexts/AuthContext'
import { useStudentSession } from '../contexts/StudentSessionContext'

export default function StudentHomePage() {
  const { onMenuToggle, menuCollapsed } = useOutletContext()
  const { displayName } = useAuth()
  const { student } = useStudentSession()
  const name = student?.fullName || displayName || 'Student'

  return (
    <section className="guide student-home">
      <Header title="Welcome" subtitle="Choose where to go" onMenuToggle={onMenuToggle} menuCollapsed={menuCollapsed} />

      <div className="student-home-hello">
        {student?.photoUrl ? (
          <img src={student.photoUrl} alt="" className="student-home-photo" />
        ) : (
          <span className="student-home-photo student-home-photo--empty" aria-hidden>
            {name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div>
          <p className="student-home-salaam">Assalamu Alaikum,</p>
          <h2 className="student-home-name">{name}</h2>
        </div>
      </div>

      <div className="student-home-cards">
        <Link to="/my-progress" className="student-home-card student-home-card--progress">
          <span className="student-home-icon" aria-hidden>
            📈
          </span>
          <strong>My Progress</strong>
          <span>See your Taraweeh plan, daily mentor scores and how you are improving.</span>
        </Link>
        <Link to="/practice" className="student-home-card student-home-card--learn">
          <span className="student-home-icon" aria-hidden>
            📖
          </span>
          <strong>Learn &amp; Practise Quran</strong>
          <span>Listen to the Qari, imitate each ayah and record your recitation.</span>
        </Link>
      </div>
    </section>
  )
}
