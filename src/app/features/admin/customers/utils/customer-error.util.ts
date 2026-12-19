import { HttpErrorResponse } from '@angular/common/http';

export function customerError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    switch (error.status) {
      case 0: return 'Não foi possível acessar o servidor. Verifique a conexão.';
      case 401: case 403: return 'Sua sessão ou permissão não permite esta operação.';
      case 404: return 'Cliente não encontrado.';
      case 409: return 'O cadastro conflita com um cliente existente. Verifique os dados.';
      case 400: case 422: return 'Verifique os dados informados.';
    }
  }
  return 'Não foi possível concluir a operação. Verifique a atualização do servidor e tente novamente.';
}
