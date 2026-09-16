import {layout} from "./layout";

interface RegistrationRequestData {
  link: string
}

export function registrationRequest({link}: RegistrationRequestData) {
  return {
    subject: "Account registration",
    text: "",
    html: layout("<h1>Account Registration Request</h1><p>click <a href='" + link + "'>here</a> to setup your account</p>")
  }
}