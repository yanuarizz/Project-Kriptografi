import { getRoleHomePath, getSession } from "../services/auth.service.js";

const session = getSession();
if (session) {
    window.location.replace(getRoleHomePath(session.role, "./"));
} else {
    window.location.replace("./pages/public/login.html");
}
