import { useState } from 'react'
import './App.css'
import {Routes , Route} from "react-router"

import EnterCode from './EnterCode'
import MeetingVideo from './MeetingRoom'

function App() {

  return (
    <div>
      <Routes>
        <Route path={"/"} element={<EnterCode/>}></Route>
        <Route path={"/VideoCall/:meeting_code"} element={<MeetingVideo/>}></Route>
      </Routes>
    </div>
  )
}

export default App
