package com.medicore.authservice.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * OpenAPI (Swagger) document for auth-service:
 * served at /v3/api-docs and, through the gateway, at /api-docs/auth.
 */
@Configuration
public class OpenApiConfig {

    /** Name of the JWT security scheme, referenced by @SecurityRequirement in controllers. */
    public static final String BEARER_AUTH = "bearerAuth";

    @Bean
    public OpenAPI authServiceOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("MediCore Auth Service API")
                        .version("1.0.0")
                        .description("""
                                Issues and validates JWT bearer tokens for MediCore.

                                **How to authenticate**
                                1. `POST /login` with your email and password to get a token.
                                2. Send it on protected requests as `Authorization: Bearer <token>`.

                                Tokens are signed with HMAC-SHA256 and expire after 10 hours.
                                Clients normally call these endpoints through the API Gateway
                                (`/auth/login`, `/auth/validate`)."""))
                .servers(List.of(
                        new Server().url("http://localhost:4004/auth")
                                .description("Through the API Gateway (recommended)"),
                        new Server().url("http://localhost:4005")
                                .description("auth-service directly (local development only)")))
                .components(new Components()
                        .addSecuritySchemes(BEARER_AUTH, new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("JWT from POST /login. Paste only the token, without \"Bearer \".")));
    }
}
