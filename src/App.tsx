import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { UiNoticeHost } from './components/UiNotice'
import { BulkCreatePage } from './pages/BulkCreatePage'
import { EditorPage } from './pages/EditorPage'
import { Hub } from './pages/Hub'
import { LandingPage } from './pages/LandingPage'
import { ValidationPage } from './pages/ValidationPage'

export default function App() {
  return (
    <BrowserRouter>
      <UiNoticeHost />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/create" element={<Hub />} />
        <Route path="/bulk" element={<BulkCreatePage />} />
        <Route path="/validate" element={<ValidationPage />} />
        <Route path="/edit/:id" element={<EditorPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
