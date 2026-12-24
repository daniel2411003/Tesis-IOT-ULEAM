import { createContext, useState, useContext, useEffect } from "react";
import Swal from "sweetalert2";
import { echo } from "../config/echo";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const savedUser = localStorage.getItem("app_user") || localStorage.getItem("iot_sesion_activa");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem("app_user");
      }
    }
  }, []);

  const login = (email, password) => {
    // Fictional login, accepting any inputs for public access simulation
    const userData = { email, name: email.split("@")[0] };
    setUser(userData);
    localStorage.setItem("app_user", JSON.stringify(userData));
    return true;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("app_user");
    localStorage.removeItem("iot_sesion_activa");
    localStorage.removeItem("iot_token_seguro");
  };

  useEffect(() => {
    if (!user?.id || !echo) return;

    const channelName = `user-session.${user.id}`;
    const channel = echo.channel(channelName);

    channel.listen(".UserSessionUpdated", (event) => {
      if (event?.action === "name_updated" && event?.data?.name) {
        const newName = event.data.name;
        setUser((prev) => (prev ? { ...prev, name: newName } : prev));
        ["iot_sesion_activa", "app_user"].forEach((key) => {
          try {
            const raw = localStorage.getItem(key);
            if (raw) {
              const parsed = JSON.parse(raw);
              localStorage.setItem(key, JSON.stringify({ ...parsed, name: newName }));
            }
          } catch (_) {}
        });
        Swal.fire({
          title: "Nombre actualizado",
          text: "Tu nombre de usuario ha sido cambiado.",
          icon: "info",
          background: "#0b0f19",
          color: "#ffffff",
          confirmButtonColor: "#2563eb",
        });
      } else if (event?.action === "credentials_changed" || event?.action === "deleted") {
        // Invalidar sesión local de inmediato para que incluso si refresca la página quede cerrada
        localStorage.removeItem("app_user");
        localStorage.removeItem("iot_sesion_activa");
        localStorage.removeItem("iot_token_seguro");

        const isDeleted = event.action === "deleted";
        Swal.fire({
          title: isDeleted ? "Cuenta eliminada" : "Credenciales actualizadas",
          text: isDeleted
            ? "Tu cuenta ha sido eliminada por un Superusuario."
            : "Tu correo, contraseña o rol ha sido cambiado por un Superusuario. Debes iniciar sesión nuevamente.",
          icon: isDeleted ? "error" : "warning",
          background: "#0b0f19",
          color: "#ffffff",
          confirmButtonColor: isDeleted ? "#ef4444" : "#2563eb",
          confirmButtonText: "Entendido",
          allowOutsideClick: false,
          allowEscapeKey: false,
        }).then(() => {
          setUser(null);
          window.location.href = "/es/login";
        });
      }
    });

    return () => {
      try {
        echo.leaveChannel(channelName);
      } catch (_) {}
    };
  }, [user?.id]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoggedIn: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
