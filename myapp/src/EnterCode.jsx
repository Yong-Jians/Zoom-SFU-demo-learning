
import { useState } from "react"
import { useNavigate } from "react-router"





export default function EnterCode() {
    const [username,setUsername] = useState("")
    const [meetingCode,setMeetingCode] = useState("")


    function GenerateRandomUserID() {
    let code = ""

    for (let i = 0 ; i < 8; i++) {
        const random = Math.round(Math.random() * 9)
        code += random.toString()
    }



    return code
}



    async function CreateMeeting() {

        const response = await fetch("/api/CreateMeeting",{
            method : "POST",
            headers : {"Content-Type" : "application/json"},
            body : JSON.stringify({username : username,user_id : GenerateRandomUserID()})
        })

        const data = await response.json()


        if (data.status == "success") {
                    navigate(`/VideoCall/${data.code}`,{state : {username : username,user_id : data.user_id}})
        }
    }

    async function JoinMeeting() {
        const response = await fetch("/api/JoinMeeting",{
            method : "POST",
            headers : {"Content-Type" : "application/json"},
            body : JSON.stringify({username : username,meeting_code : meetingCode,user_id : GenerateRandomUserID()})
        })

        const data = await response.json()

        alert(data.status)

                if (data.status == "success") {
                    navigate(`/VideoCall/${data.code}`,{state : {username : username,user_id : data.user_id}})
        }
    }



    const navigate = useNavigate()
    return (
        <div>
            <input placeholder="Enter your username:" onChange={(e)=> {setUsername(e.target.value)}} required></input>
            <input placeholder="Enter meeting code:" onChange={(e) => {setMeetingCode(e.target.value)}} required></input>
            <button onClick={JoinMeeting}>Join Meeting</button>
            <button onClick={CreateMeeting}>Create Meeting</button>
        </div>
    )
}