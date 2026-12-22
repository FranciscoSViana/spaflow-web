import {
    LegalDocument,
    LegalReleaseConfig
} from '../models/legal-document.model';

export const LEGAL_RELEASE_V2: LegalReleaseConfig = {

    version: 'v2',

    responsibleName: 'Francisco Santos Viana',

    contactEmail: 'franciscoviana.corporativo@gmail.com',

    termsUrl: '/legal/termos/v2',

    privacyUrl: '/legal/privacidade/v2'
};

export const TERMS_DOCUMENT_V2: LegalDocument = {

    type: 'TERMS',

    version: LEGAL_RELEASE_V2.version,

    title: 'Termos de Uso do SpaFlow',

    introduction:
        'Estes termos disciplinam a adesão e a utilização do SpaFlow ' +
        'durante o programa piloto gratuito, após a abertura oficial ' +
        'das inscrições para esta versão.',

    sections: [

        {
            heading: '1. Identificação da plataforma',

            paragraphs: [
                'O SpaFlow é uma plataforma de software destinada à ' +
                'gestão de estabelecimentos de bem-estar, beleza, ' +
                'estética e serviços relacionados.',

                'A plataforma é inicialmente operada por Francisco ' +
                'Santos Viana, pessoa física, responsável pela sua ' +
                'administração e disponibilização.',

                'O canal de atendimento é ' +
                LEGAL_RELEASE_V2.contactEmail + '.'
            ]
        },

        {
            heading: '2. Serviços disponibilizados',

            paragraphs: [
                'O SpaFlow disponibiliza recursos de gestão de ' +
                'estabelecimentos, profissionais, serviços, clientes, ' +
                'agendamentos, disponibilidade, registros financeiros, ' +
                'comunicações, relatórios e páginas públicas, conforme ' +
                'as funcionalidades habilitadas para cada estabelecimento.',

                'A plataforma fornece ferramentas tecnológicas de gestão ' +
                'e não realiza diretamente os atendimentos oferecidos ' +
                'pelos estabelecimentos cadastrados.',

                'O SpaFlow não substitui orientação médica, jurídica, ' +
                'contábil ou profissional especializada.'
            ]
        },

        {
            heading: '3. Cadastro e adesão',

            paragraphs: [
                'A participação depende do preenchimento correto das ' +
                'informações solicitadas, da confirmação do endereço ' +
                'de e-mail e da análise administrativa do cadastro.',

                'O envio da solicitação não garante a aprovação ou a ' +
                'ativação imediata do estabelecimento.',

                'O responsável pelo cadastro declara possuir capacidade ' +
                'legal e autorização para representar o estabelecimento.',

                'A administração poderá solicitar esclarecimentos ou ' +
                'recusar solicitações incompatíveis com os critérios ' +
                'do programa piloto, respeitada a legislação aplicável.'
            ]
        },

        {
            heading: '4. Programa piloto gratuito',

            paragraphs: [
                'A adesão ao programa piloto não possui cobrança de ' +
                'mensalidade ou taxa de assinatura do SpaFlow.',

                'O período piloto poderá receber melhorias, ajustes ' +
                'de funcionalidades e limitações operacionais durante ' +
                'a evolução da plataforma.',

                'A gratuidade inicial não constitui garantia de ' +
                'gratuidade permanente para contratações futuras.',

                'Eventuais planos pagos, preços, limites e condições ' +
                'comerciais serão apresentados previamente. Nenhuma ' +
                'assinatura paga será iniciada automaticamente em razão ' +
                'da adesão ao piloto gratuito.'
            ]
        },

        {
            heading: '5. Segurança e utilização das contas',

            paragraphs: [
                'Cada usuário deve utilizar suas próprias credenciais ' +
                'e manter seus dados de acesso protegidos.',

                'O responsável pelo estabelecimento deve administrar ' +
                'adequadamente as permissões de seus colaboradores e ' +
                'comunicar suspeitas de utilização indevida.',

                'É proibido tentar acessar dados de outros ' +
                'estabelecimentos sem autorização, explorar falhas, ' +
                'fraudar registros ou comprometer a segurança da plataforma.'
            ]
        },

        {
            heading: '6. Responsabilidades dos estabelecimentos',

            paragraphs: [
                'Cada estabelecimento permanece responsável pelos ' +
                'serviços que oferece, qualificações profissionais, ' +
                'licenças, condições de atendimento, preços e obrigações ' +
                'perante seus clientes.',

                'As políticas de agendamento, cancelamento, reagendamento ' +
                'e cobrança devem ser apresentadas aos clientes de forma ' +
                'clara e respeitar a legislação aplicável.',

                'O estabelecimento deve manter seus registros atualizados ' +
                'e utilizar os dados pessoais de clientes e colaboradores ' +
                'somente para finalidades legítimas e autorizadas.'
            ]
        },

        {
            heading: '7. Publicação de páginas e conteúdos',

            paragraphs: [
                'Os estabelecimentos poderão configurar páginas ' +
                'institucionais e divulgar informações sobre seus ' +
                'serviços, profissionais e formas de contato.',

                'O responsável pela publicação deve possuir os direitos ' +
                'e autorizações necessários para utilizar os textos, ' +
                'imagens, marcas e demais conteúdos disponibilizados.',

                'A publicação de conteúdo não transfere ao SpaFlow ' +
                'a titularidade da marca ou dos materiais do estabelecimento.',

                'Conteúdos ilícitos, discriminatórios, fraudulentos ' +
                'ou que violem direitos de terceiros poderão ser removidos.'
            ]
        },

        {
            heading: '8. Proteção de dados',

            paragraphs: [
                'O tratamento de dados pessoais deve observar a Política ' +
                'de Privacidade do SpaFlow e a legislação aplicável.',

                'O programa piloto não é destinado à manutenção de ' +
                'prontuários clínicos ou ao armazenamento de dados ' +
                'sensíveis de saúde, biometria ou informações equivalentes ' +
                'em campos livres ou observações.',

                'A utilização de informações dos clientes para ' +
                'publicidade ou outras finalidades próprias depende ' +
                'das condições legais correspondentes.'
            ]
        },

        {
            heading: '9. Disponibilidade e suporte',

            paragraphs: [
                'A plataforma poderá passar por manutenções, ' +
                'atualizações e interrupções técnicas.',

                'Durante o piloto, não é contratado um nível ' +
                'específico de disponibilidade ou prazo de suporte.',

                'Problemas técnicos, erros cadastrais e dúvidas poderão ' +
                'ser comunicados pelo canal oficial de atendimento.'
            ]
        },

        {
            heading: '10. Encerramento e suspensão',

            paragraphs: [
                'O estabelecimento poderá solicitar o encerramento de ' +
                'sua participação por meio do canal de atendimento.',

                'A administração poderá restringir acessos diante de ' +
                'fraudes, riscos de segurança, uso indevido ou outras ' +
                'situações justificadas, observados os direitos aplicáveis.',

                'O encerramento não elimina automaticamente obrigações ' +
                'legais, registros necessários ou responsabilidades ' +
                'decorrentes dos atendimentos já realizados.',

                'Solicitações de acesso, cópia ou destinação dos dados ' +
                'poderão ser encaminhadas pelo canal de atendimento.'
            ]
        },

        {
            heading: '11. Responsabilidade',

            paragraphs: [
                'O estabelecimento e o SpaFlow respondem por suas ' +
                'respectivas atividades e obrigações, de acordo com a ' +
                'legislação aplicável e as circunstâncias de cada situação.',

                'A utilização da plataforma não afasta responsabilidades ' +
                'decorrentes de falhas imputáveis a qualquer das partes, ' +
                'nem restringe direitos legalmente assegurados.'
            ]
        },

        {
            heading: '12. Versionamento e aceite',

            paragraphs: [
                'A solicitação de cadastro exige o aceite da versão ' +
                'vigente destes termos e a ciência da Política de Privacidade.',

                'O SpaFlow registra a versão informada no aceite, ' +
                'a solicitação correspondente e sua data de criação.',

                'Alterações materiais serão identificadas por uma nova ' +
                'versão dos documentos. Quando necessário, deverão ser ' +
                'comunicadas e submetidas a novo aceite.',

                'Esta versão se destina às solicitações comerciais ' +
                'realizadas após a abertura oficial do programa piloto.'
            ]
        },

        {
            heading: '13. Atendimento',

            paragraphs: [
                'Dúvidas, solicitações, reclamações e comunicações ' +
                'relacionadas à utilização do SpaFlow poderão ser ' +
                'encaminhadas a Francisco Santos Viana pelo e-mail ' +
                LEGAL_RELEASE_V2.contactEmail + '.'
            ]
        }
    ]
};

export const PRIVACY_DOCUMENT_V2: LegalDocument = {

    type: 'PRIVACY',

    version: LEGAL_RELEASE_V2.version,

    title: 'Política de Privacidade do SpaFlow',

    introduction:
        'Esta política descreve como os dados pessoais são tratados ' +
        'no contexto do cadastro, da administração e da utilização ' +
        'da plataforma SpaFlow durante o programa piloto.',

    sections: [

        {
            heading: '1. Responsável e alcance',

            paragraphs: [
                'O SpaFlow é inicialmente administrado por Francisco ' +
                'Santos Viana, pessoa física.',

                'Esta política abrange os tratamentos realizados para ' +
                'cadastro de estabelecimentos, administração de contas, ' +
                'segurança, atendimento e funcionamento da plataforma.',

                'O canal de comunicação sobre privacidade é ' +
                LEGAL_RELEASE_V2.contactEmail + '.'
            ]
        },

        {
            heading: '2. Papéis no tratamento de dados',

            paragraphs: [
                'O SpaFlow atua como controlador nas operações em que ' +
                'determina as finalidades e os elementos essenciais do ' +
                'tratamento, como análise de cadastro de estabelecimentos, ' +
                'administração da plataforma e prevenção de abusos.',

                'Cada estabelecimento determina as finalidades do ' +
                'tratamento dos dados de seus próprios clientes e ' +
                'colaboradores, conforme suas atividades.',

                'Quando processa esses dados em nome do estabelecimento ' +
                'e segundo suas instruções, o SpaFlow atua como operador, ' +
                'consideradas as circunstâncias concretas do tratamento.'
            ]
        },

        {
            heading: '3. Dados tratados',

            paragraphs: [
                'No cadastro de estabelecimentos podem ser tratados ' +
                'nome do responsável, e-mail, telefone, informações ' +
                'comerciais, endereço, CEP, cidade e estado.',

                'Para pessoas jurídicas, podem ser tratados CNPJ, razão ' +
                'social, nome fantasia e classificação da atividade econômica.',

                'A identificação como pessoa física no cadastro do ' +
                'piloto não exige consulta automatizada de CPF.',

                'Durante a utilização da plataforma podem ser tratados ' +
                'dados cadastrais de usuários e clientes, informações ' +
                'de profissionais, serviços, horários, agendamentos, ' +
                'registros financeiros e comunicações operacionais.',

                'Também podem ser tratados identificadores de sessão, ' +
                'informações técnicas de acesso, registros de auditoria ' +
                'e dados necessários à segurança dos sistemas.'
            ]
        },

        {
            heading: '4. Origem das informações e consultas externas',

            paragraphs: [
                'Os dados são obtidos principalmente das informações ' +
                'fornecidas pelos usuários e estabelecimentos, das ' +
                'operações realizadas na plataforma e de consultas ' +
                'cadastrais solicitadas durante o preenchimento.',

                'Para facilitar o cadastro, o SpaFlow utiliza consultas ' +
                'de CEP pelo ViaCEP e de CNPJ pela BrasilAPI.',

                'Essas consultas enviam o identificador necessário ' +
                'à pesquisa cadastral ao serviço correspondente.',

                'O preenchimento automático não substitui a conferência ' +
                'dos dados pelo responsável e não representa certificação ' +
                'de identidade ou regularidade perante autoridades.'
            ]
        },

        {
            heading: '5. Finalidades e fundamentos do tratamento',

            paragraphs: [
                'Os dados são utilizados para analisar solicitações, ' +
                'verificar endereços de e-mail, provisionar estabelecimentos, ' +
                'gerenciar contas e disponibilizar funcionalidades contratadas.',

                'Também são utilizados para atendimento, segurança, ' +
                'prevenção de fraudes, rastreabilidade de operações, ' +
                'cumprimento de obrigações aplicáveis e exercício regular ' +
                'de direitos.',

                'Conforme a operação, o tratamento poderá fundamentar-se ' +
                'na execução de contrato ou nas medidas preliminares ' +
                'solicitadas pelo titular, no cumprimento de obrigação ' +
                'legal, no exercício regular de direitos ou no legítimo ' +
                'interesse, quando presentes seus requisitos legais.',

                'Quando uma finalidade exigir consentimento, este deverá ' +
                'ser solicitado de maneira específica e separada. O aceite ' +
                'dos termos não constitui consentimento genérico para ' +
                'todas as utilizações de dados pessoais.'
            ]
        },

        {
            heading: '6. Informações públicas',

            paragraphs: [
                'Informações selecionadas e publicadas pelos ' +
                'estabelecimentos em suas páginas institucionais ' +
                'poderão ser visualizadas por visitantes.',

                'O responsável deve conferir quais informações serão ' +
                'divulgadas e evitar a publicação indevida de dados ' +
                'pessoais de clientes ou colaboradores.',

                'Dados administrativos e cadastrais restritos não ' +
                'devem integrar o diretório público.'
            ]
        },

        {
            heading: '7. Compartilhamento e fornecedores',

            paragraphs: [
                'Para operar a plataforma, poderão participar do ' +
                'tratamento fornecedores de hospedagem, armazenamento ' +
                'de dados, comunicação eletrônica e consultas cadastrais.',

                'A infraestrutura utilizada inclui Google Cloud, Neon ' +
                'para o banco de dados, Brevo para comunicações por e-mail, ' +
                'ViaCEP e BrasilAPI para consultas cadastrais.',

                'O compartilhamento deverá limitar-se às informações ' +
                'necessárias para cada finalidade e observar as ' +
                'responsabilidades aplicáveis aos respectivos agentes.',

                'Quando houver transferência internacional de dados, ' +
                'deverão ser adotados os fundamentos e os mecanismos ' +
                'exigidos pela LGPD e pela regulamentação da ANPD.'
            ]
        },

        {
            heading: '8. Cookies e mecanismos de sessão',

            paragraphs: [
                'A plataforma utiliza mecanismos técnicos necessários ' +
                'ao funcionamento das contas, à autenticação, à ' +
                'proteção de sessões e à prevenção de requisições indevidas.',

                'Cookies e outros identificadores técnicos podem ser ' +
                'utilizados para essas funcionalidades essenciais.',

                'Imagens ou recursos externos publicados em páginas ' +
                'podem gerar comunicações técnicas com seus servidores ' +
                'de origem.',

                'Caso sejam introduzidas tecnologias opcionais de ' +
                'publicidade ou rastreamento, suas finalidades e ' +
                'condições deverão ser informadas separadamente.'
            ]
        },

        {
            heading: '9. Segurança',

            paragraphs: [
                'O SpaFlow utiliza controles de autenticação, autorização, ' +
                'segregação de estabelecimentos, validação de operações ' +
                'e mecanismos de proteção de dados e sessões.',

                'Os acessos administrativos devem ser limitados às ' +
                'permissões necessárias de cada usuário.',

                'Eventos de segurança e suspeitas de acessos indevidos ' +
                'deverão ser avaliados, tratados e comunicados conforme ' +
                'as obrigações aplicáveis.'
            ]
        },

        {
            heading: '10. Retenção e encerramento',

            paragraphs: [
                'Os dados são necessários durante a análise das ' +
                'solicitações e a utilização dos serviços.',

                'Após o encerramento, a conservação deverá limitar-se ' +
                'aos períodos e finalidades necessários para conclusão ' +
                'de operações, cumprimento de obrigações, preservação ' +
                'de registros exigíveis e exercício regular de direitos.',

                'Dados cujo tratamento não seja mais necessário deverão ' +
                'ser eliminados ou anonimizados, observadas as hipóteses ' +
                'legais de conservação e os procedimentos aplicáveis.',

                'As obrigações de retenção dos registros de atendimento ' +
                'e financeiros também devem ser consideradas pelo ' +
                'estabelecimento responsável.'
            ]
        },

        {
            heading: '11. Direitos dos titulares',

            paragraphs: [
                'Nos termos da legislação aplicável, os titulares ' +
                'podem solicitar informações sobre o tratamento, ' +
                'confirmação de sua existência, acesso e correção ' +
                'dos dados pessoais.',

                'Também poderão solicitar, quando cabível, bloqueio, ' +
                'anonimização, eliminação, portabilidade, informações ' +
                'sobre compartilhamento, oposição ao tratamento e ' +
                'revogação de consentimento.',

                'As solicitações podem ser encaminhadas para ' +
                LEGAL_RELEASE_V2.contactEmail + '. Poderá ser necessária ' +
                'a verificação da identidade do solicitante.',

                'Quando o tratamento for de responsabilidade de um ' +
                'estabelecimento, a solicitação poderá ser direcionada ' +
                'ao controlador correspondente, com a cooperação do SpaFlow.',

                'O titular também poderá recorrer à Autoridade Nacional ' +
                'de Proteção de Dados, observados os procedimentos aplicáveis.'
            ]
        },

        {
            heading: '12. Dados sensíveis e menores de idade',

            paragraphs: [
                'O programa piloto não se destina ao armazenamento ' +
                'de prontuários clínicos, diagnósticos, informações ' +
                'de saúde ou outros dados pessoais sensíveis.',

                'A criação de contas administrativas é destinada a ' +
                'pessoas com capacidade legal para utilizar o serviço ' +
                'ou representar o estabelecimento.',

                'Eventual tratamento de dados de crianças e adolescentes ' +
                'dependerá de avaliação específica, das condições legais ' +
                'aplicáveis e da proteção de seus melhores interesses.'
            ]
        },

        {
            heading: '13. Alterações desta política',

            paragraphs: [
                'Alterações relevantes nas finalidades, nas condições ' +
                'de tratamento ou nos fornecedores poderão exigir ' +
                'atualização desta política.',

                'Cada revisão material será identificada por uma ' +
                'nova versão, preservando-se a identificação dos ' +
                'documentos anteriormente disponibilizados.',

                'A versão atual se destina ao programa piloto gratuito.'
            ]
        }
    ]
};
